package com.eventregistration.backend.registration;

import com.eventregistration.backend.event.*;
import com.eventregistration.backend.notification.TicketNotifications;
import com.eventregistration.backend.registration.dto.RegisterRequest;
import com.eventregistration.backend.ticket.TicketService;
import com.eventregistration.backend.ticket.dto.TicketResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Clock;
import java.util.UUID;
import static com.eventregistration.backend.event.EventService.ACTIVE;
import static org.springframework.http.HttpStatus.*;

@Service
@RequiredArgsConstructor
public class RegistrationService {
    private final EventRepository events;
    private final RegistrationRepository registrations;
    private final TicketService tickets;
    private final Clock clock;
    private final TicketNotifications notifications;

    @Transactional
    public TicketResponse register(UUID id, RegisterRequest request) {
        // The event lock serializes capacity and duplicate checks for this event.
        var event = events.lockById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Event not found"));
        var now = clock.instant();
        if (event.getStatus() != EventStatus.PUBLISHED || !event.getEndsAt().isAfter(now)) {
            throw new ResponseStatusException(CONFLICT, "This event is no longer accepting registrations");
        }
        if (registrations.existsByEventIdAndEmailAndStatusIn(id, request.email(), RegistrationStatus.LIVE)) {
            throw new ResponseStatusException(CONFLICT, "This email is already registered for this event");
        }
        if (registrations.countByEventIdAndStatusIn(id, ACTIVE) >= event.getCapacity()) {
            throw new ResponseStatusException(CONFLICT, "This event is full");
        }
        var registration = new Registration(event, request.fullName(), request.email(), request.mobile(),
                tickets.newCode(), now);
        var saved = registrations.saveAndFlush(registration);
        boolean emailQueued = notifications.queue(saved.getId(), TicketNotifications.Kind.REGISTRATION);
        return tickets.render(saved, emailQueued);
    }
}
