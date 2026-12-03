package com.eventregistration.backend.config;

import com.eventregistration.backend.ticket.TicketService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.List;
import java.util.UUID;
import static com.eventregistration.backend.config.TimeConfig.MANILA;

@Component
@Profile("dev | prod")
@RequiredArgsConstructor
public class DemoSeed implements ApplicationRunner {
    private static final UUID MEETUP = UUID.fromString("7d019d77-abf6-40f0-a319-a1859033b90a");
    private static final UUID WORKSHOP = UUID.fromString("419f8353-ac79-4d8d-ba8c-36daa3d6ffdd");
    private static final List<String> MEETUP_ATTENDEES = List.of(
            "Andrea Villanueva", "Miguel Dela Cruz", "Sofia Abellana", "Gabriel Lim", "Camille Rosales",
            "Paolo Mendoza", "Isabel Cabahug", "Rafael Tan", "Bianca Navarro", "Daniel Sarmiento",
            "Leah Villamor", "Nico Flores", "Mika Santos", "Marco Alvarado", "Janelle Yu",
            "Adrian Bautista", "Patricia Rama", "Enzo Go", "Alyssa Mercado", "Julian Escario",
            "Hannah Reyes", "Emilio Gonzales", "Nicole Chua", "Joshua Cortes", "Katrina Salazar",
            "Lucas Ong", "Mara Del Rosario", "Anton Castillo", "Clara Padilla", "Luis Fernandez");
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final Clock clock;
    private final TicketService tickets;
    private final Environment environment;

    @Value("${app.demo.seed:false}") private boolean enabled;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (environment.matchesProfiles("prod")) {
            if (SecurityConfig.demoStaffEnabled(environment)) seedStaffAccounts();
            return;
        }
        if (!enabled) return;
        LocalDate today = LocalDate.now(clock);
        insertEvent(MEETUP, "Cebu Dev Meetup 2026", "Ayala Center Cebu, Function Room 2",
                "Meet Cebu developers for lightning talks, practical engineering stories, and open networking.",
                today.atTime(9, 0).atZone(MANILA), today.plusDays(1).atStartOfDay(MANILA));
        seedMeetupAttendees();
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
        seedStaffAccounts();
    }

    private void seedStaffAccounts() {
        seedStaff("Demo Organizer", "demo.organizer", "organizer.2026", "ORGANIZER");
        seedStaff("Demo Door Staff", "demo.door", "doorstaff.2026", "DOOR_STAFF");
    }

    private void seedMeetupAttendees() {
        int capacity = jdbc.queryForObject("SELECT capacity FROM events WHERE id = ? FOR UPDATE", Integer.class, MEETUP);
        int registered = jdbc.queryForObject("""
                SELECT count(*) FROM registrations WHERE event_id = ? AND status IN ('CONFIRMED', 'CHECKED_IN')
                """, Integer.class, MEETUP);
        for (int index = 0; index < MEETUP_ATTENDEES.size(); index++) {
            int number = index + 1;
            UUID id = UUID.nameUUIDFromBytes((MEETUP + ":demo-attendee:" + number).getBytes(StandardCharsets.UTF_8));
            jdbc.update("""
                    UPDATE registrations SET ticket_code = 'EVT-' || substring(ticket_code FROM 6)
                    WHERE id = ? AND event_id = ? AND ticket_code LIKE 'DEMO-%'
                    """, id, MEETUP);
            if (registered >= capacity) continue;
            registered += jdbc.update("""
                    INSERT INTO registrations (id, event_id, full_name, email, mobile, ticket_code, status, registered_at)
                    VALUES (?, ?, ?, ?, ?, ?, 'CONFIRMED', ?) ON CONFLICT DO NOTHING
                    """, id, MEETUP, MEETUP_ATTENDEES.get(index), "meetup-attendee" + number + "@example.com",
                    "09%09d".formatted(100 + number), tickets.newCode(), OffsetDateTime.now(clock));
        }
    }

    private void seedStaff(String name, String username, String password, String role) {
        boolean ready = jdbc.query("""
                SELECT password_hash FROM staff_users WHERE username = ? AND role = ? AND active
                """, (row, index) -> row.getString("password_hash"), username, role)
                .stream().anyMatch(hash -> passwords.matches(password, hash));
        if (ready) return;
        jdbc.update("""
                INSERT INTO staff_users (id, name, username, password_hash, role)
                VALUES (?, ?, ?, ?, ?) ON CONFLICT (username) DO UPDATE
                SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role, active = true,
                    security_version = staff_users.security_version + 1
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
