package com.eventregistration.backend.staff;

import com.eventregistration.backend.audit.AuditService;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.nio.charset.StandardCharsets;
import java.util.*;
import static com.eventregistration.backend.audit.AuditService.Action.*;
import static org.springframework.http.HttpStatus.*;

@Service
@RequiredArgsConstructor
public class StaffAccountService {
    public record Account(UUID id, String username, String name, StaffRole role, boolean active) {}
    public record Create(@NotBlank @Pattern(regexp = "[a-zA-Z0-9._-]{3,40}") String username,
                         @NotBlank @Size(max=120) String name, @NotBlank String password, @NotNull StaffRole role) {}
    public record Update(@NotBlank @Size(max=120) String name, @NotNull StaffRole role, @NotNull Boolean active,
                         String password) {}

    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwords;
    private final AuditService audit;
    private final org.springframework.core.env.Environment environment;

    public List<Account> list() {
        return jdbc.query("SELECT id,username,name,role,active FROM staff_users ORDER BY username", (r, i) ->
                new Account(r.getObject("id", UUID.class), r.getString("username"), r.getString("name"),
                        StaffRole.valueOf(r.getString("role")), r.getBoolean("active")));
    }

    @Transactional
    public Account create(Create data) {
        UUID id = UUID.randomUUID();
        String username = data.username().toLowerCase(Locale.ROOT);
        int created = jdbc.update("""
                INSERT INTO staff_users(id,username,name,password_hash,role)
                VALUES (?, ?, ?, ?, ?) ON CONFLICT(username) DO NOTHING
                """, id, username, data.name().strip(), hash(data.password()), data.role().name());
        if (created == 0) throw new ResponseStatusException(CONFLICT, "That username is already in use");
        audit.staff(STAFF_CREATED, "STAFF", id, null);
        return new Account(id, username, data.name().strip(), data.role(), true);
    }

    @Transactional
    public Account update(UUID id, Update data) {
        jdbc.execute("SELECT pg_advisory_xact_lock(62575103)");
        var old = jdbc.query("SELECT username,name,role,active FROM staff_users WHERE id=? FOR UPDATE", (r, i) ->
                new Account(id, r.getString("username"), r.getString("name"), StaffRole.valueOf(r.getString("role")),
                        r.getBoolean("active")), id).stream().findFirst()
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Staff account not found"));
        if (environment.matchesProfiles("prod") && data.active()
                && com.eventregistration.backend.config.SecurityConfig.isDemoAccount(old.username())) {
            throw new ResponseStatusException(CONFLICT, "Demo accounts are managed by the deployment");
        }
        boolean roleChanged = old.role() != data.role();
        boolean activeChanged = old.active() != data.active();
        boolean passwordChanged = data.password() != null && !data.password().isEmpty();
        if (old.active() && old.role() == StaffRole.ORGANIZER && (!data.active() || roleChanged)) {
            int organizers = Objects.requireNonNull(jdbc.queryForObject(
                    """
                    SELECT count(*) FROM staff_users WHERE active AND role='ORGANIZER'
                    AND (NOT ? OR username NOT IN ('demo.staff', 'demo.organizer', 'demo.door'))
                    """, Integer.class, environment.matchesProfiles("prod")));
            if (organizers == 1) throw new ResponseStatusException(CONFLICT, "Keep at least one active organizer");
        }
        String name = data.name().strip();
        String password = passwordChanged ? hash(data.password()) : null;
        jdbc.update("""
                UPDATE staff_users SET name=?,role=?,active=?,password_hash=COALESCE(?,password_hash),
                    security_version=security_version+? WHERE id=?
                """, name, data.role().name(), data.active(), password,
                roleChanged || activeChanged || passwordChanged ? 1 : 0, id);
        if (roleChanged) audit.staff(STAFF_ROLE_UPDATED, "STAFF", id, null);
        if (activeChanged) audit.staff(data.active() ? STAFF_ACTIVATED : STAFF_DEACTIVATED, "STAFF", id, null);
        if (passwordChanged) audit.staff(STAFF_PASSWORD_RESET, "STAFF", id, null);
        if (!old.name().equals(name)) audit.staff(STAFF_NAME_UPDATED, "STAFF", id, null);
        return new Account(id, old.username(), name, data.role(), data.active());
    }

    private String hash(String password) {
        if (password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72 || password.isBlank()) {
            throw new ResponseStatusException(BAD_REQUEST, "Use a password with at least 12 characters and at most 72 UTF-8 bytes");
        }
        return passwords.encode(password);
    }
}
