package com.eventregistration.backend.event;

import jakarta.persistence.*;
import lombok.Getter;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "events")
@Getter
public class Event {
    @Id private UUID id;
    private String title;
    @Column(columnDefinition = "text") private String description;
    private String venue;
    private Instant startsAt;
    private Instant endsAt;
    private int capacity;
    @Enumerated(EnumType.STRING) private EventStatus status;

    protected Event() {}

    Event(UUID id) { this.id = id; }

    void update(com.eventregistration.backend.event.dto.EventRequest request, java.time.ZoneId zone) {
        title = request.title().strip();
        description = request.description().strip();
        venue = request.venue().strip();
        startsAt = request.date().atTime(request.startTime()).atZone(zone).toInstant();
        var endDate = request.endDate() == null ? request.date() : request.endDate();
        endsAt = endDate.atTime(request.endTime()).atZone(zone).toInstant();
        capacity = request.capacity();
        status = request.status();
    }

    void changeStatus(EventStatus next) { status = next; }

    public boolean acceptsRegistrationsAt(Instant now) {
        return status == EventStatus.PUBLISHED && endsAt.isAfter(now);
    }
}
