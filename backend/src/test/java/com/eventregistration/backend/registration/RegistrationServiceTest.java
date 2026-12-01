package com.eventregistration.backend.registration;

import com.eventregistration.backend.event.Event;
import com.eventregistration.backend.event.EventRepository;
import com.eventregistration.backend.registration.dto.RegisterRequest;
import com.eventregistration.backend.ticket.TicketService;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;
import static com.eventregistration.backend.event.EventService.ACTIVE;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RegistrationServiceTest {
    private final EventRepository events = mock(EventRepository.class);
    private final RegistrationRepository registrations = mock(RegistrationRepository.class);
    private final TicketService tickets = mock(TicketService.class);
    private final Instant now = Instant.parse("2026-11-27T00:00:00Z");
    private final RegistrationService service = new RegistrationService(events, registrations, tickets,
            Clock.fixed(now, ZoneOffset.UTC), mock(com.eventregistration.backend.notification.TicketNotifications.class));
    private final UUID id = UUID.randomUUID();
    private final RegisterRequest request = new RegisterRequest("Example Attendee", " TEST@example.com ", "09171234567");

    @Test
    void rejectsDuplicateNormalizedEmailAndFullEvent() {
        var event = mock(Event.class);
        when(events.lockById(id)).thenReturn(Optional.of(event));
        when(event.acceptsRegistrationsAt(now)).thenReturn(true);
        when(event.getCapacity()).thenReturn(30);
        when(registrations.existsByEventIdAndEmailAndStatusIn(id, "test@example.com", RegistrationStatus.LIVE))
                .thenReturn(true, false);
        when(registrations.countByEventIdAndStatusIn(id, ACTIVE)).thenReturn(30L);

        assertEquals("This email is already registered for this event",
                assertThrows(ResponseStatusException.class, () -> service.register(id, request)).getReason());
        assertEquals("This event is full",
                assertThrows(ResponseStatusException.class, () -> service.register(id, request)).getReason());
        verify(registrations, never()).saveAndFlush(any());
    }
}
