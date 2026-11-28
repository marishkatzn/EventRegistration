package com.eventregistration.backend.auth;

import com.eventregistration.backend.staff.StaffRepository;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;

public final class StaffSessionFilter extends OncePerRequestFilter {
    private final StaffRepository staff;

    public StaffSessionFilter(StaffRepository staff) { this.staff = staff; }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = org.springframework.web.util.UrlPathHelper.defaultInstance.getPathWithinApplication(request);
        return !path.startsWith("/api/staff/") && !path.equals("/api/auth/session");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof StaffPrincipal principal
                && staff.findByUsername(principal.getUsername()).filter(user -> user.isActive()
                        && user.getSecurityVersion() == principal.securityVersion()).isEmpty()) {
            var session = request.getSession(false);
            if (session != null) session.invalidate();
            SecurityContextHolder.clearContext();
            response.setStatus(401);
            return;
        }
        chain.doFilter(request, response);
    }
}
