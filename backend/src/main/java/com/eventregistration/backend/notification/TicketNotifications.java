package com.eventregistration.backend.notification;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import java.time.*;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TicketNotifications {
    public enum Kind { REGISTRATION, PROMOTION }

    private final JdbcTemplate jdbc;
    private final Clock clock;
    @Value("${MAIL_ENABLED:false}") private boolean enabled;

    @Transactional(propagation = Propagation.MANDATORY)
    public boolean queue(UUID registration, Kind kind) {
        if (!enabled) return false;
        var now = OffsetDateTime.now(clock);
        return jdbc.update("""
                INSERT INTO notification_outbox(id,registration_id,kind,created_at,next_attempt_at)
                VALUES (?,?,?,?,?) ON CONFLICT(registration_id,kind) DO NOTHING
                """, UUID.randomUUID(), registration, kind.name(), now, now) == 1;
    }
}
