package com.eventregistration.backend.auth;

import org.springframework.security.core.Authentication;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    public record Session(String username, String role) {}

    @GetMapping("/csrf")
    CsrfToken csrf(CsrfToken token) { return token; }

    @GetMapping("/session")
    Session session(Authentication authentication) {
        String role = authentication.getAuthorities().stream()
                .map(authority -> authority.getAuthority()).filter(value -> value.startsWith("ROLE_"))
                .findFirst().orElseThrow().substring(5);
        return new Session(authentication.getName(), role);
    }
}
