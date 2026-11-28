package com.eventregistration.backend.audit;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.util.UUID;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

@RestController
@RequiredArgsConstructor
public class AuditController {
    private final AuditService audit;

    @GetMapping("/api/staff/audit")
    AuditService.Results list(@RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "") String search,
            @RequestParam(required = false) AuditService.Action action, @RequestParam(required = false) UUID staffId,
            @RequestParam(required = false) UUID eventId, @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to) {
        if (page < 0 || page > 10_000 || search.length() > 150 || from != null && to != null && from.isAfter(to)) {
            throw new ResponseStatusException(BAD_REQUEST, "Invalid audit filters");
        }
        return audit.list(page, search, action, staffId, eventId, from, to);
    }
}
