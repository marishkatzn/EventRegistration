package com.eventregistration.backend.auth;

import com.eventregistration.backend.staff.StaffUser;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.core.userdetails.User;

public final class StaffPrincipal extends User {
    private final long securityVersion;

    public StaffPrincipal(StaffUser staff) {
        super(staff.getUsername(), staff.getPasswordHash(), staff.isActive(), true, true, true,
                AuthorityUtils.createAuthorityList("ROLE_" + staff.getRole()));
        securityVersion = staff.getSecurityVersion();
    }

    public long securityVersion() { return securityVersion; }
}
