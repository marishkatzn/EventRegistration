package com.eventregistration.backend.checkin.dto;

import jakarta.validation.constraints.*;

public record CheckInRequest(@NotBlank(message = "Enter a ticket code") @Size(max = 40) String ticketCode) {}
