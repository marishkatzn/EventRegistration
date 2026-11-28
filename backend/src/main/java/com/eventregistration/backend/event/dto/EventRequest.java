package com.eventregistration.backend.event.dto;

import com.eventregistration.backend.event.EventStatus;
import jakarta.validation.constraints.*;
import java.time.*;

public record EventRequest(@NotBlank @Size(max=255) String title, @NotBlank @Size(max=10000) String description,
                           @NotBlank @Size(max=255) String venue, @NotNull LocalDate date, LocalDate endDate,
                           @NotNull LocalTime startTime, @NotNull LocalTime endTime,
                           @NotNull @Min(1) Integer capacity, @NotNull EventStatus status) {
    @AssertTrue(message = "End time must be after start time")
    public boolean isTimeRangeValid() {
        if (date == null || startTime == null || endTime == null) return true;
        LocalDate effectiveEndDate = endDate == null ? date : endDate;
        return effectiveEndDate.atTime(endTime).isAfter(date.atTime(startTime));
    }
}
