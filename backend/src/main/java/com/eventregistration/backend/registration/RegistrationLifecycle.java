package com.eventregistration.backend.registration;

import com.eventregistration.backend.event.Event;
import com.eventregistration.backend.event.EventService;
import com.eventregistration.backend.audit.AuditService;
import com.eventregistration.backend.notification.TicketNotifications;
import static com.eventregistration.backend.audit.AuditService.Action.REGISTRATION_CANCELLED;
import static com.eventregistration.backend.audit.AuditService.Action.WAITLIST_PROMOTED;
import com.eventregistration.backend.registration.dto.RegisterRequest;
import com.eventregistration.backend.staff.StaffRepository;
import com.eventregistration.backend.ticket.TicketService;
import com.eventregistration.backend.ticket.dto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.Clock;
import java.util.*;
import static com.eventregistration.backend.event.EventService.ACTIVE;
import static com.eventregistration.backend.registration.RegistrationStatus.*;
import static org.springframework.http.HttpStatus.*;

@Service
@RequiredArgsConstructor
public class RegistrationLifecycle {
    private final EventService events;
    private final RegistrationRepository registrations;
    private final StaffRepository staff;
    private final TicketService tickets;
    private final Clock clock;
    private final AuditService audit;
    private final TicketNotifications notifications;

    @Transactional
    public TicketResponse join(UUID id, RegisterRequest request) {
        var event = events.lock(id);
        requireAvailable(event);
        if (registrations.existsByEventIdAndEmailAndStatusIn(id, request.email(), RegistrationStatus.LIVE)) {
            throw new ResponseStatusException(CONFLICT, "This email already has a registration or waitlist entry");
        }
        if (registrations.countByEventIdAndStatusIn(id, ACTIVE) < event.getCapacity()) {
            throw new ResponseStatusException(CONFLICT, "A spot is available. Register for the event instead.");
        }
        var row = new Registration(event, request.fullName(), request.email(), request.mobile(),
                tickets.newCode(), clock.instant(), WAITLISTED);
        return tickets.render(registrations.saveAndFlush(row));
    }

    @Transactional
    public TicketResponse cancelOwned(TicketLookup request) {
        String code = TicketService.normalizeCode(request.ticketCode());
        UUID eventId = registrations.findOwnedEventId(code, RegisterRequest.normalizeEmail(request.email()))
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Ticket not found"));
        events.lock(eventId);
        var row = registrations.findByEventIdAndTicketCode(eventId, code)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Ticket not found"));
        if (cancel(row)) audit.attendeeCancellation(row.getId(), eventId);
        return tickets.render(row);
    }

    @Transactional
    public void cancelStaff(UUID id, String code) {
        events.lock(id);
        var row = registrations.findByEventIdAndTicketCode(id, TicketService.normalizeCode(code))
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Ticket not found"));
        if (cancel(row)) audit.staff(REGISTRATION_CANCELLED, "REGISTRATION", row.getId(), id);
    }

    private boolean cancel(Registration row) {
        if (row.getStatus() == CANCELLED) return false;
        if (row.getStatus() == CHECKED_IN) {
            throw new ResponseStatusException(CONFLICT, "Undo check-in before cancelling this registration");
        }
        row.cancel(clock.instant());
        return true;
    }

    @Transactional
    public void promote(UUID id, String username) {
        var event = events.lock(id);
        requireAvailable(event);
        if (registrations.countByEventIdAndStatusIn(id, ACTIVE) >= event.getCapacity()) {
            throw new ResponseStatusException(CONFLICT, "No spots are available");
        }
        var row = registrations.findFirstByEventIdAndStatusOrderByRegisteredAtAscIdAsc(id, WAITLISTED)
                .orElseThrow(() -> new ResponseStatusException(CONFLICT, "The waitlist is empty"));
        row.promote(clock.instant(), staff.findByUsername(username).orElseThrow());
        audit.staff(WAITLIST_PROMOTED, "REGISTRATION", row.getId(), id);
        notifications.queue(row.getId(), TicketNotifications.Kind.PROMOTION);
    }

    private void requireAvailable(Event event) {
        if (!event.acceptsRegistrationsAt(clock.instant())) {
            throw new ResponseStatusException(CONFLICT, "This event is no longer accepting registrations");
        }
    }
}
