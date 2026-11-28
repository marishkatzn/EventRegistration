package com.eventregistration.backend.staff;

import com.eventregistration.backend.staff.dto.AttendeeList;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class AttendeeController {
    private final AttendeeService attendees;
    private final com.eventregistration.backend.registration.RegistrationLifecycle lifecycle;

    @PostMapping("/api/staff/events/{id}/attendees/{code}/cancel")
    @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    void cancel(@PathVariable UUID id, @PathVariable String code) { lifecycle.cancelStaff(id, code); }

    @GetMapping("/api/staff/events/{id}/attendees.csv")
    org.springframework.http.ResponseEntity<String> export(@PathVariable UUID id) {
        var csv = attendees.export(id);
        return org.springframework.http.ResponseEntity.ok()
                .header("Content-Disposition", "attachment; filename=\"" + csv.filename() + "\"")
                .contentType(new org.springframework.http.MediaType("text", "csv", java.nio.charset.StandardCharsets.UTF_8))
                .body(csv.content());
    }

    @GetMapping("/api/staff/events/{id}/attendees")
    AttendeeList list(@PathVariable UUID id, @RequestParam(defaultValue = "") String search) {
        return attendees.list(id, search);
    }
}
