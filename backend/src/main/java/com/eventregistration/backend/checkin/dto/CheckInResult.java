package com.eventregistration.backend.checkin.dto;

import java.time.Instant;

public record CheckInResult(Status status, String message, String attendeeName, Instant checkedInAt) {
    public enum Status { CHECKED_IN, ALREADY_CHECKED_IN, INVALID_TICKET, UNAVAILABLE, WAITLISTED, CANCELLED }
}
