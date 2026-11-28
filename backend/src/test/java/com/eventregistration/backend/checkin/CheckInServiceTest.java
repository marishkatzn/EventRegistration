package com.eventregistration.backend.checkin;

import com.eventregistration.backend.event.*;
import com.eventregistration.backend.registration.*;
import com.eventregistration.backend.staff.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import java.time.*;
import java.util.*;
import static com.eventregistration.backend.checkin.dto.CheckInResult.Status.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CheckInServiceTest {
    private final RegistrationRepository registrations = mock(RegistrationRepository.class);
    private final EventService events = mock(EventService.class);
    private final StaffRepository staff = mock(StaffRepository.class);
    private final UUID id = UUID.randomUUID();
    private final Event event = mock(Event.class);
    private final Instant now = Instant.parse("2026-11-26T17:00:00Z");
    private final Clock clock = Clock.fixed(now, ZoneOffset.UTC);
    private final org.springframework.jdbc.core.JdbcTemplate jdbc = mock(org.springframework.jdbc.core.JdbcTemplate.class);
    private final CheckInService service = new CheckInService(registrations, events, staff, clock, jdbc, mock(com.eventregistration.backend.audit.AuditService.class));
    private final Registration registration = new Registration(event, "Demo Attendee", "demo@example.com",
            "09171234567", "EVT-TEST", now);

    @BeforeEach
    void setUp() {
        when(events.lock(id)).thenReturn(event);
        when(event.getStartsAt()).thenReturn(Instant.parse("2026-11-27T01:00:00Z"));
        when(registrations.findByEventIdAndTicketCode(id, "EVT-TEST")).thenReturn(Optional.of(registration));
    }

    @Test
    void preservesOriginalCheckIn() {
        var user = mock(StaffUser.class);
        when(staff.findByUsername("staff")).thenReturn(Optional.of(user));
        var first = service.checkIn(id, "evt-test", "staff");
        var retry = service.checkIn(id, "EVT-TEST", "staff");
        assertEquals(CHECKED_IN, first.status());
        assertEquals("Demo Attendee", first.attendeeName());
        assertEquals(ALREADY_CHECKED_IN, retry.status());
        assertEquals(now, retry.checkedInAt());
        assertSame(user, registration.getCheckedInBy());
        verify(staff, times(1)).findByUsername("staff");
    }

    @Test
    void undoKeepsOriginalCheckInInHistoryAndAllowsAnotherCheckIn() {
        var original = mock(StaffUser.class);
        var undoer = mock(StaffUser.class);
        var originalId = UUID.randomUUID();
        var undoerId = UUID.randomUUID();
        when(original.getId()).thenReturn(originalId);
        when(undoer.getId()).thenReturn(undoerId);
        when(staff.findByUsername("staff")).thenReturn(Optional.of(undoer));
        registration.checkIn(now.minusSeconds(60), original);

        service.undo(id, "EVT-TEST", "staff");

        verify(jdbc).update(contains("INSERT INTO checkin_history"), any(UUID.class), eq(registration.getId()),
                eq(undoerId), eq(OffsetDateTime.now(clock)), eq(now.minusSeconds(60).atOffset(ZoneOffset.UTC)), eq(originalId));
        assertEquals(RegistrationStatus.CONFIRMED, registration.getStatus());
        assertNull(registration.getCheckedInAt());
        assertNull(registration.getCheckedInBy());
        assertEquals(CHECKED_IN, service.checkIn(id, "EVT-TEST", "staff").status());
    }

    @Test
    void rejectsOtherDateAndUnknownCodes() {
        when(event.getStartsAt()).thenReturn(now.plus(Duration.ofDays(1)));
        assertEquals(UNAVAILABLE, service.checkIn(id, "EVT-TEST", "staff").status());
        assertEquals(INVALID_TICKET, service.checkIn(id, "INVALID", "staff").status());
        var other = UUID.randomUUID();
        when(events.lock(other)).thenReturn(event);
        assertEquals(INVALID_TICKET, service.checkIn(other, "EVT-TEST", "staff").status());
        assertNull(registration.getCheckedInAt());
    }
}
