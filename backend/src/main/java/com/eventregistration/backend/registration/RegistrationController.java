package com.eventregistration.backend.registration;

import com.eventregistration.backend.registration.dto.RegisterRequest;
import com.eventregistration.backend.ticket.dto.TicketResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class RegistrationController {
    private final RegistrationService registrations;

    @PostMapping("/api/events/{id}/registrations")
    @ResponseStatus(HttpStatus.CREATED)
    TicketResponse register(@PathVariable UUID id, @Valid @RequestBody RegisterRequest request) {
        return registrations.register(id, request);
    }
}
