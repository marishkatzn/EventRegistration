package com.eventregistration.backend.event;

import com.eventregistration.backend.event.dto.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequiredArgsConstructor
public class EventController {
    private final EventService events;

    @GetMapping("/api/events")
    List<EventResponse> list() { return events.list(false); }

    @GetMapping("/api/events/{id}")
    EventResponse details(@PathVariable UUID id) { return events.details(id); }

    @GetMapping("/api/staff/events")
    List<EventResponse> staffEvents() { return events.list(true); }

    @PostMapping("/api/staff/events")
    @ResponseStatus(HttpStatus.CREATED)
    EventResponse create(@Valid @RequestBody EventRequest request) { return events.save(null, request); }

    @PutMapping("/api/staff/events/{id}")
    EventResponse update(@PathVariable UUID id, @Valid @RequestBody EventRequest request) {
        return events.save(id, request);
    }

    @PostMapping("/api/staff/events/{id}/publish")
    EventResponse publish(@PathVariable UUID id) { return events.transition(id, EventStatus.PUBLISHED); }

    @PostMapping("/api/staff/events/{id}/close")
    EventResponse close(@PathVariable UUID id) { return events.transition(id, EventStatus.CLOSED); }
}
