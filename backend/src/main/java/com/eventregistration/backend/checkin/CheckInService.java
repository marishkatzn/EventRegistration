package com.eventregistration.backend.checkin;

import com.eventregistration.backend.checkin.dto.CheckInResult;
import com.eventregistration.backend.audit.AuditService;
import com.eventregistration.backend.event.EventService;
import com.eventregistration.backend.registration.*;
import com.eventregistration.backend.staff.StaffRepository;
import com.eventregistration.backend.ticket.TicketService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.UUID;
import static com.eventregistration.backend.checkin.dto.CheckInResult.Status.*;
import static com.eventregistration.backend.config.TimeConfig.MANILA;

@Service
@RequiredArgsConstructor
public class CheckInService {
    private final RegistrationRepository registrations;
    private final EventService events;
    private final StaffRepository staff;
    private final Clock clock;

    private final org.springframework.jdbc.core.JdbcTemplate jdbc;
    private final AuditService audit;

    @Transactional
    public void undo(UUID eventId, String code, String username) {
        events.lock(eventId);
        var row = registrations.findByEventIdAndTicketCode(eventId, TicketService.normalizeCode(code))
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Ticket not found"));
        if (row.getStatus() != RegistrationStatus.CHECKED_IN) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT, "This registration is not checked in");
        }
        var user = staff.findByUsername(username).orElseThrow();
        jdbc.update("""
                INSERT INTO checkin_history (id, registration_id, action, performed_by, performed_at,
                    previous_checked_in_at, previous_checked_in_by)
                VALUES (?, ?, 'UNDO', ?, ?, ?, ?)
                """, UUID.randomUUID(), row.getId(), user.getId(), OffsetDateTime.now(clock),
                row.getCheckedInAt().atOffset(ZoneOffset.UTC), row.getCheckedInBy().getId());
        row.undoCheckIn();
        audit.staff(AuditService.Action.CHECK_IN_UNDONE, "REGISTRATION", row.getId(), eventId);
    }

    public com.eventregistration.backend.checkin.dto.CheckInCounter counter(UUID eventId) {
        events.get(eventId);
        var counts = new java.util.EnumMap<RegistrationStatus, Long>(RegistrationStatus.class);
        registrations.countStatuses(eventId).forEach(row -> counts.put(row.getStatus(), row.getTotal()));
        long checkedIn = counts.getOrDefault(RegistrationStatus.CHECKED_IN, 0L);
        return new com.eventregistration.backend.checkin.dto.CheckInCounter(checkedIn,
                checkedIn + counts.getOrDefault(RegistrationStatus.CONFIRMED, 0L));
    }

    @Transactional
    public CheckInResult checkIn(UUID eventId, String code, String username) {
        var event = events.lock(eventId);
        var match = registrations.findByEventIdAndTicketCode(eventId, TicketService.normalizeCode(code));
        if (match.isEmpty()) {
            return new CheckInResult(INVALID_TICKET, "Invalid ticket", null, null);
        }
        var registration = match.get();
        if (registration.getStatus() == RegistrationStatus.WAITLISTED) {
            return new CheckInResult(WAITLISTED, "On waitlist — not confirmed", null, null);
        }
        if (registration.getStatus() == RegistrationStatus.CANCELLED) {
            return new CheckInResult(CANCELLED, "Cancelled", null, null);
        }
        var now = clock.instant().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        if (!now.atZone(MANILA).toLocalDate().equals(event.getStartsAt().atZone(MANILA).toLocalDate())) {
            return new CheckInResult(UNAVAILABLE, "Check-in is only available on the event day (Asia/Manila)",
                    null, null);
        }
        if (registration.getStatus() == RegistrationStatus.CHECKED_IN) {
            return new CheckInResult(ALREADY_CHECKED_IN, "Already checked in", registration.getFullName(),
                    registration.getCheckedInAt());
        }
        if (registration.getStatus() != RegistrationStatus.CONFIRMED) {
            return new CheckInResult(INVALID_TICKET, "Invalid ticket", null, null);
        }
        registration.checkIn(now, staff.findByUsername(username).orElseThrow());
        audit.staff(AuditService.Action.CHECKED_IN, "REGISTRATION", registration.getId(), eventId);
        return new CheckInResult(CHECKED_IN, "Checked in", registration.getFullName(), now);
    }
}
