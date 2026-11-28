package com.eventregistration.backend.auth;

import com.eventregistration.backend.staff.StaffUser;
import org.junit.jupiter.api.*;
import org.springframework.mock.web.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import java.time.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class RequestLimitsTest {
    private final Clock clock = mock(Clock.class);
    private final Instant now = Instant.parse("2026-11-29T01:00:00Z");
    private final RequestLimits limits = new RequestLimits(clock, 10, 2, 2, 3);

    @BeforeEach
    void startWindow() { when(clock.instant()).thenReturn(now); }

    @AfterEach
    void clearSession() { SecurityContextHolder.clearContext(); }

    @Test
    void lookupAndLoginReturn429AndRecoverWithoutTrustingForwardedIp() throws Exception {
        for (String path : new String[] {"/api/tickets/lookup", "/api/auth/login"}) {
            assertEquals(200, send(path, "10.0.0.1").getStatus());
            assertEquals(200, send(path, "10.0.0.2").getStatus());
            var blocked = send(path, "10.0.0.3");
            assertEquals(429, blocked.getStatus());
            assertEquals("10", blocked.getHeader("Retry-After"));
        }
        when(clock.instant()).thenReturn(now.plusSeconds(10));
        assertEquals(200, send("/api/tickets/lookup", "10.0.0.4").getStatus());
    }

    @Test
    void checkInUsesTheStaffIdentity() throws Exception {
        String endpoint = "/api/staff/events/event-id/check-in";
        authenticate("staff-one");
        for (int count = 0; count < 3; count++) assertEquals(200, send(endpoint, "10.0.0.1").getStatus());
        assertEquals(429, send(endpoint, "10.0.0.1").getStatus());
        authenticate("staff-two");
        assertEquals(200, send(endpoint, "10.0.0.1").getStatus());
    }

    private void authenticate(String username) {
        var user = mock(StaffUser.class);
        when(user.getUsername()).thenReturn(username);
        when(user.getPasswordHash()).thenReturn("unused");
        when(user.getRole()).thenReturn("DOOR_STAFF");
        var principal = new StaffPrincipal(user);
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated(principal, null, principal.getAuthorities()));
    }

    private MockHttpServletResponse send(String path, String spoofedAddress) throws Exception {
        var request = new MockHttpServletRequest("POST", path);
        request.addHeader("X-Forwarded-For", spoofedAddress);
        var response = new MockHttpServletResponse();
        limits.doFilter(request, response, new MockFilterChain());
        return response;
    }
}
