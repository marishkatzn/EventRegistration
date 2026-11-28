package com.eventregistration.backend.event.dto;

import com.eventregistration.backend.event.Event;
import java.time.Instant;
import java.util.UUID;

public record EventResponse(UUID id, String title, String description, String venue, Instant startsAt,
                            Instant endsAt, int capacity, long remaining, String status,
                            com.eventregistration.backend.event.EventStatus publicationStatus, long registered) {
    public static EventResponse from(Event event, long registered, Instant now) {
        long remaining = Math.max(0, event.getCapacity() - registered);
        String status = event.getStatus() != com.eventregistration.backend.event.EventStatus.PUBLISHED ? event.getStatus().name()
                : !event.getEndsAt().isAfter(now) ? "ENDED" : remaining == 0 ? "FULL" : "OPEN";
        return new EventResponse(event.getId(), event.getTitle(), event.getDescription(), event.getVenue(),
                event.getStartsAt(), event.getEndsAt(), event.getCapacity(), remaining, status, event.getStatus(), registered);
    }
}
