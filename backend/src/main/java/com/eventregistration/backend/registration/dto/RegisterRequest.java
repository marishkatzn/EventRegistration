package com.eventregistration.backend.registration.dto;

import jakarta.validation.constraints.*;
import java.util.Locale;

public record RegisterRequest(
        @NotBlank(message = "Enter your full name") @Size(max = 120) String fullName,
        @NotBlank(message = "Enter your email address") @Email(message = "Enter a valid email address")
        @Size(max = 254) String email,
        @NotBlank @Pattern(regexp = "09[0-9]{9}", message = "Enter an 11-digit number starting with 09") String mobile) {
    public RegisterRequest {
        fullName = fullName == null ? null : fullName.strip();
        email = normalizeEmail(email);
        mobile = mobile == null ? null : mobile.strip();
    }

    public static String normalizeEmail(String email) {
        return email == null ? null : email.strip().toLowerCase(Locale.ROOT);
    }
}
