package com.eventregistration.backend.config;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.UUID;
import static com.eventregistration.backend.config.TimeConfig.MANILA;

@Component
@Profile("dev & !prod")
@RequiredArgsConstructor
public class DemoSeed implements ApplicationRunner {
    private static final UUID MEETUP = UUID.fromString("7d019d77-abf6-40f0-a319-a1859033b90a");
    private static final UUID WORKSHOP = UUID.fromString("419f8353-ac79-4d8d-ba8c-36daa3d6ffdd");
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final Clock clock;

    @Value("${app.demo.seed:false}") private boolean enabled;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!enabled) return;
        LocalDate today = LocalDate.now(clock);
        insertEvent(MEETUP, "Cebu Dev Meetup 2026", "Ayala Center Cebu, Function Room 2",
                "Meet Cebu developers for lightning talks, practical engineering stories, and open networking.",
                today.atTime(9, 0).atZone(MANILA), today.plusDays(1).atStartOfDay(MANILA));
        int created = insertEvent(WORKSHOP, "Cebu Design Systems Workshop", "Cebu IT Park, Studio Hall",
                "A hands-on workshop on accessible components and design systems for product teams.",
                today.plusDays(7).atTime(13, 0).atZone(MANILA), today.plusDays(7).atTime(16, 0).atZone(MANILA));
        if (created == 1) {
            for (int index = 1; index <= 30; index++) {
                jdbc.update("""
                        INSERT INTO registrations (id, event_id, full_name, email, mobile, ticket_code, status, registered_at)
                        VALUES (?, ?, ?, ?, ?, ?, 'CONFIRMED', ?)
                        """, UUID.randomUUID(), WORKSHOP, "Demo Attendee " + index,
                        "attendee" + index + "@example.com", "09%09d".formatted(index),
                        "DEMO-" + UUID.randomUUID().toString().replace("-", "").toUpperCase(java.util.Locale.ROOT), OffsetDateTime.now(clock));
            }
        }
        seedStaff("Demo Organizer", "demo.staff", "CebuDemo!2026", "ORGANIZER");
        seedStaff("Demo Door Staff", "demo.door", "CebuDoor!2026", "DOOR_STAFF");
    }

    private void seedStaff(String name, String username, String password, String role) {
        jdbc.update("""
                INSERT INTO staff_users (id, name, username, password_hash, role)
                VALUES (?, ?, ?, ?, ?) ON CONFLICT (username) DO NOTHING
                """, UUID.randomUUID(), name, username, passwords.encode(password), role);
    }

    private int insertEvent(UUID id, String title, String venue, String description, ZonedDateTime start,
                            ZonedDateTime end) {
        return jdbc.update("""
                INSERT INTO events (id, title, venue, description, starts_at, ends_at, capacity, status)
                VALUES (?, ?, ?, ?, ?, ?, 30, 'PUBLISHED') ON CONFLICT (id) DO NOTHING
                """, id, title, venue, description, start.toOffsetDateTime(), end.toOffsetDateTime());
    }
}
