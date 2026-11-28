package com.eventregistration.backend.checkin;

import com.eventregistration.backend.checkin.dto.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class CheckInController {
    private final CheckInService checkIns;
    private final com.eventregistration.backend.event.EventRepository events;

    record CheckInEvent(UUID id, String title, java.time.Instant startsAt) {}

    @GetMapping("/api/staff/check-in/events")
    java.util.List<CheckInEvent> events() {
        return events.findAllByOrderByStartsAtDesc().stream()
                .filter(event -> event.getStatus() != com.eventregistration.backend.event.EventStatus.DRAFT)
                .map(event -> new CheckInEvent(event.getId(), event.getTitle(), event.getStartsAt())).toList();
    }

    @GetMapping("/api/staff/events/{id}/check-in/count")
    CheckInCounter counter(@PathVariable UUID id) { return checkIns.counter(id); }

    @PostMapping("/api/staff/events/{id}/attendees/{code}/undo-check-in")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void undo(@PathVariable UUID id, @PathVariable String code, Principal principal) {
        checkIns.undo(id, code, principal.getName());
    }

    @PostMapping("/api/staff/events/{id}/check-in")
    CheckInResult checkIn(@PathVariable UUID id, @Valid @RequestBody CheckInRequest body, Principal principal) {
        return checkIns.checkIn(id, body.ticketCode(), principal.getName());
    }
}
