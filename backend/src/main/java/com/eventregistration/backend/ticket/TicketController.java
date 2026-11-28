package com.eventregistration.backend.ticket;

import com.eventregistration.backend.ticket.dto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class TicketController {
    private final TicketService tickets;
    private final com.eventregistration.backend.registration.RegistrationLifecycle lifecycle;

    @PostMapping("/api/tickets/cancel")
    TicketResponse cancel(@RequestBody TicketLookup request) { return lifecycle.cancelOwned(request); }

    @PostMapping("/api/tickets/lookup")
    TicketResponse lookup(@RequestBody TicketLookup request) { return tickets.lookup(request); }
}
