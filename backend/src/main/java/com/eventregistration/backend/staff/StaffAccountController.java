package com.eventregistration.backend.staff;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/staff/accounts")
@RequiredArgsConstructor
public class StaffAccountController {
    private final StaffAccountService accounts;

    @GetMapping
    List<StaffAccountService.Account> list() { return accounts.list(); }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    StaffAccountService.Account create(@Valid @RequestBody StaffAccountService.Create data) { return accounts.create(data); }

    @PutMapping("/{id}")
    StaffAccountService.Account update(@PathVariable UUID id, @Valid @RequestBody StaffAccountService.Update data) {
        return accounts.update(id, data);
    }
}
