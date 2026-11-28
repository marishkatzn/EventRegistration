package com.eventregistration.backend.auth;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;
import java.time.Clock;
import java.util.*;

public final class RequestLimits extends OncePerRequestFilter {
    private record Window(long expires, int hits) {}
    private final Map<String, Window> windows = new HashMap<>();
    private final Clock clock;
    private final int duration;
    private final int lookup;
    private final int login;
    private final int checkIn;

    public RequestLimits(Clock clock, int duration, int lookup, int login, int checkIn) {
        if (Math.min(Math.min(duration, lookup), Math.min(login, checkIn)) < 1) {
            throw new IllegalArgumentException("Request limits must be positive");
        }
        this.clock = clock;
        this.duration = duration;
        this.lookup = lookup;
        this.login = login;
        this.checkIn = checkIn;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (!"POST".equals(request.getMethod())) {
            chain.doFilter(request, response);
            return;
        }
        String path = org.springframework.web.util.UrlPathHelper.defaultInstance.getPathWithinApplication(request);
        String identity = request.getRemoteAddr();
        String key = null;
        int limit = 0;
        if (path.equals("/api/auth/login")) {
            key = "login:" + identity; limit = login;
        } else if (path.equals("/api/tickets/lookup") || path.equals("/api/tickets/cancel")) {
            key = "ticket:" + identity; limit = lookup;
        } else if (path.startsWith("/api/staff/events/") && path.endsWith("/check-in")) {
            var auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.getPrincipal() instanceof StaffPrincipal principal) {
                key = "check-in:" + principal.getUsername(); limit = checkIn;
            }
        }
        long retry = key == null ? 0 : record(key, limit);
        if (retry == 0) {
            chain.doFilter(request, response);
            return;
        }
        response.setStatus(429);
        response.setHeader("Retry-After", Long.toString(retry));
        response.setHeader("Cache-Control", "no-store");
        response.setContentType("application/json");
        response.getWriter().write("{\"message\":\"Too many requests. Wait a moment and try again.\"}");
    }

    synchronized long record(String key, int limit) {
        long now = clock.instant().getEpochSecond();
        var window = windows.get(key);
        if (window == null || window.expires <= now) {
            if (windows.size() >= 20_000) {
                windows.values().removeIf(value -> value.expires <= now);
                if (windows.size() >= 20_000) return duration;
            }
            windows.put(key, new Window(now + duration, 1));
        } else if (window.hits >= limit) {
            return window.expires - now;
        } else {
            windows.put(key, new Window(window.expires, window.hits + 1));
        }
        return 0;
    }
}
