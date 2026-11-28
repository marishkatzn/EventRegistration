package com.eventregistration.backend.waitlist;

import com.eventregistration.backend.registration.RegistrationLifecycle;
import com.eventregistration.backend.registration.dto.RegisterRequest;
import com.eventregistration.backend.staff.AttendeeService;
import com.eventregistration.backend.staff.dto.AttendeeList;
import com.eventregistration.backend.ticket.dto.TicketResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class WaitlistController {
    private final RegistrationLifecycle lifecycle;
    private final AttendeeService attendees;

    @PostMapping("/api/events/{id}/waitlist")
    @ResponseStatus(HttpStatus.CREATED)
    TicketResponse join(@PathVariable UUID id, @Valid @RequestBody RegisterRequest request) {
        return lifecycle.join(id, request);
    }

    @GetMapping("/api/staff/events/{id}/waitlist")
    AttendeeList list(@PathVariable UUID id) { return attendees.waitlist(id); }

    @PostMapping("/api/staff/events/{id}/waitlist/promote")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void promote(@PathVariable UUID id, Principal staff) { lifecycle.promote(id, staff.getName()); }
}
