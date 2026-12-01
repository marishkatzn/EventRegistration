package com.eventregistration.backend.staff.dto;

import com.eventregistration.backend.registration.RegistrationStatus;
import java.time.Instant;
import java.util.List;

public record AttendeeList(int capacity, long registered, long checkedIn, List<Attendee> attendees) {
    public record Attendee(String fullName, String email, String mobile, String ticketCode,
                           Instant registeredAt, RegistrationStatus status, Instant checkedInAt,
                           String checkedInBy, Integer position, String promotedBy) {}
}
