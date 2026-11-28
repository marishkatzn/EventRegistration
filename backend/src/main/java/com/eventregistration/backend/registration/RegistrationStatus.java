package com.eventregistration.backend.registration;

public enum RegistrationStatus {
    CONFIRMED, CHECKED_IN, WAITLISTED, CANCELLED;

    public static final java.util.List<RegistrationStatus> LIVE = java.util.List.of(CONFIRMED, CHECKED_IN, WAITLISTED);
}
