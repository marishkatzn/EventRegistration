package com.eventregistration.backend.event;

import com.eventregistration.backend.event.dto.*;
import com.eventregistration.backend.audit.AuditService;
import static com.eventregistration.backend.audit.AuditService.Action.*;
import org.springframework.transaction.annotation.Transactional;
import static com.eventregistration.backend.config.TimeConfig.MANILA;
import static org.springframework.http.HttpStatus.CONFLICT;
import com.eventregistration.backend.registration.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
@RequiredArgsConstructor
public class EventService {
    public static final List<RegistrationStatus> ACTIVE =
            List.of(RegistrationStatus.CONFIRMED, RegistrationStatus.CHECKED_IN);
    private final EventRepository events;
    private final RegistrationRepository registrations;
    private final Clock clock;
    private final AuditService audit;

    public Event get(UUID id) {
        return events.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Event not found"));
    }

    public EventResponse details(UUID id) {
        var event = get(id);
        if (event.getStatus() != EventStatus.PUBLISHED) throw new ResponseStatusException(NOT_FOUND, "Event not found");
        return response(event, clock.instant());
    }

    public List<EventResponse> list(boolean staff) {
        Instant now = clock.instant();
        var result = staff ? events.findAllByOrderByStartsAtDesc()
                : events.findByStatusOrderByStartsAtAsc(EventStatus.PUBLISHED);
        return result.stream().map(event -> response(event, now)).toList();
    }

    public Event lock(UUID id) {
        return events.lockById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Event not found"));
    }

    @Transactional
    public EventResponse save(UUID id, EventRequest request) {
        var event = id == null ? new Event(UUID.randomUUID()) : lock(id);
        long registered = id == null ? 0 : registrations.countByEventIdAndStatusIn(id, ACTIVE);
        if (request.capacity() < registered) {
            throw new ResponseStatusException(CONFLICT, "Capacity cannot be below " + registered + " active registrations");
        }
        EventStatus previous = event.getStatus();
        validateStatus(previous, request.status());
        event.update(request, MANILA);
        if (id == null) event = events.saveAndFlush(event);
        audit.staff(id == null ? EVENT_CREATED : EVENT_EDITED, "EVENT", event.getId(), event.getId());
        recordStatusChange(event, previous);
        return EventResponse.from(event, registered, clock.instant());
    }

    @Transactional
    public EventResponse transition(UUID id, EventStatus next) {
        var event = lock(id);
        validateStatus(event.getStatus(), next);
        EventStatus previous = event.getStatus();
        event.changeStatus(next);
        recordStatusChange(event, previous);
        return response(event, clock.instant());
    }

    private void recordStatusChange(Event event, EventStatus previous) {
        if (event.getStatus() == previous) return;
        if (event.getStatus() == EventStatus.PUBLISHED) {
            audit.staff(EVENT_PUBLISHED, "EVENT", event.getId(), event.getId());
        } else if (event.getStatus() == EventStatus.CLOSED) {
            audit.staff(EVENT_CLOSED, "EVENT", event.getId(), event.getId());
        }
    }

    private void validateStatus(EventStatus current, EventStatus next) {
        if ((current == EventStatus.CLOSED && next != current)
                || (current == EventStatus.PUBLISHED && next == EventStatus.DRAFT)) {
            throw new ResponseStatusException(CONFLICT, "This event status transition is unavailable");
        }
    }

    private EventResponse response(Event event, Instant now) {
        return EventResponse.from(event, registrations.countByEventIdAndStatusIn(event.getId(), ACTIVE), now);
    }
}
