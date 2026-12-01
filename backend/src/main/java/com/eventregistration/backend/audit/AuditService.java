package com.eventregistration.backend.audit;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import java.time.*;
import java.util.*;
import static com.eventregistration.backend.config.TimeConfig.MANILA;

@Service
@RequiredArgsConstructor
public class AuditService {
    public enum Action {
        EVENT_CREATED, EVENT_EDITED, EVENT_PUBLISHED, EVENT_CLOSED, REGISTRATION_CANCELLED,
        WAITLIST_PROMOTED, CHECKED_IN, CHECK_IN_UNDONE, STAFF_CREATED, STAFF_ROLE_UPDATED,
        STAFF_DEACTIVATED, STAFF_ACTIVATED, STAFF_NAME_UPDATED, STAFF_PASSWORD_RESET
    }

    public record Entry(UUID id, String actor, String action, String targetType, UUID targetId,
                        UUID eventId, String event, String description, Instant createdAt,
                        String actorName, String targetName) {}
    public record Results(List<Entry> entries, boolean hasNext) {}

    private final JdbcTemplate jdbc;
    private final Clock clock;

    @Transactional(propagation = Propagation.MANDATORY)
    public void staff(Action action, String type, UUID targetId, UUID eventId) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        String username = auth == null ? null : auth.getName();
        if (username == null) {
            append(null, "SYSTEM", "System", action, type, targetId, eventId);
            return;
        }
        UUID id = jdbc.queryForObject("SELECT id FROM staff_users WHERE username = ?", UUID.class, username);
        append(id, "STAFF", username, action, type, targetId, eventId);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void attendeeCancellation(UUID id, UUID eventId) {
        append(null, "ATTENDEE", "Attendee", Action.REGISTRATION_CANCELLED, "REGISTRATION", id, eventId);
    }

    private void append(UUID staffId, String actorType, String actor, Action action, String targetType,
                        UUID target, UUID event) {
        String description = action.name().toLowerCase(Locale.ROOT).replace('_', ' ');
        jdbc.update("""
                INSERT INTO audit_logs(id,staff_user_id,actor_type,actor_identifier,action,target_type,
                                       target_id,event_id,description,created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, UUID.randomUUID(), staffId, actorType, actor, action.name(), targetType, target, event,
                description, OffsetDateTime.now(clock));
    }

    public Results list(int page, String search, Action action, UUID staffId, UUID eventId, LocalDate from, LocalDate to) {
        var sql = new StringBuilder("""
                SELECT a.*, e.title AS event_title, actor.name AS actor_name,
                       coalesce(target_event.title, target_registration.full_name, target_staff.name) AS target_name
                FROM audit_logs a
                LEFT JOIN events e ON a.event_id = e.id
                LEFT JOIN staff_users actor ON a.staff_user_id = actor.id
                LEFT JOIN events target_event ON a.target_type = 'EVENT' AND a.target_id = target_event.id
                LEFT JOIN registrations target_registration
                    ON a.target_type = 'REGISTRATION' AND a.target_id = target_registration.id
                LEFT JOIN staff_users target_staff ON a.target_type = 'STAFF' AND a.target_id = target_staff.id
                WHERE true
                """);
        List<Object> args = new ArrayList<>();
        if (!search.isBlank()) {
            sql.append("""
                     AND strpos(lower(concat_ws(' ', a.actor_identifier, actor.name, a.action, a.target_id,
                         e.title, target_event.title, target_registration.full_name, target_staff.name,
                         target_staff.username, a.description)), ?) > 0
                    """);
            args.add(search.strip().toLowerCase(Locale.ROOT));
        }
        if (action != null) { sql.append(" AND a.action=?"); args.add(action.name()); }
        if (staffId != null) { sql.append(" AND a.staff_user_id=?"); args.add(staffId); }
        if (eventId != null) { sql.append(" AND a.event_id=?"); args.add(eventId); }
        if (from != null) { sql.append(" AND a.created_at>=?"); args.add(from.atStartOfDay(MANILA).toOffsetDateTime()); }
        if (to != null) { sql.append(" AND a.created_at<?"); args.add(to.plusDays(1).atStartOfDay(MANILA).toOffsetDateTime()); }
        sql.append(" ORDER BY a.created_at DESC,a.id DESC LIMIT 26 OFFSET ?");
        args.add((long) page * 25);
        var entries = jdbc.query(sql.toString(), (r, row) -> new Entry(
                r.getObject("id", UUID.class), r.getString("actor_identifier"), r.getString("action"),
                r.getString("target_type"), r.getObject("target_id", UUID.class), r.getObject("event_id", UUID.class),
                r.getString("event_title"), r.getString("description"),
                r.getObject("created_at", OffsetDateTime.class).toInstant(),
                r.getString("actor_name"), r.getString("target_name")), args.toArray());
        return new Results(entries.stream().limit(25).toList(), entries.size() > 25);
    }
}
