package com.eventregistration.backend.config;

import com.eventregistration.backend.staff.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.util.Locale;

@Profile("prod")
@Component
@RequiredArgsConstructor
public class ProductionBootstrap implements ApplicationRunner {
    private final JdbcTemplate jdbc;
    private final StaffAccountService accounts;
    @Value("${BOOTSTRAP_ORGANIZER_USERNAME:}") private String organizerUsername;
    @Value("${BOOTSTRAP_ORGANIZER_PASSWORD:}") private String organizerPassword;
    @Value("${BOOTSTRAP_DOOR_USERNAME:}") private String doorUsername;
    @Value("${BOOTSTRAP_DOOR_PASSWORD:}") private String doorPassword;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        jdbc.execute("SELECT pg_advisory_xact_lock(62575103)");
        provision(organizerUsername, organizerPassword, "Organizer", StaffRole.ORGANIZER);
        provision(doorUsername, doorPassword, "Door Staff", StaffRole.DOOR_STAFF);
        var productionOrganizer = accounts.list().stream().anyMatch(staff ->
                staff.active() && staff.role() == StaffRole.ORGANIZER && !SecurityConfig.isDemoAccount(staff.username()));
        if (!productionOrganizer) throw new IllegalStateException("Configure a non-demo active Organizer before production startup");
    }

    private void provision(String username, String password, String name, StaffRole role) {
        String account = username.strip().toLowerCase(Locale.ROOT);
        if (account.isEmpty() && password.isEmpty()) return;
        if (password.isBlank() || !account.matches("[a-z0-9._-]{3,40}") || SecurityConfig.isDemoAccount(account)) {
            throw new IllegalStateException("Configure a non-demo username and password for " + name);
        }
        var existing = accounts.list().stream().filter(staff -> staff.username().equals(account)).findFirst();
        if (existing.isEmpty()) {
            accounts.create(new StaffAccountService.Create(account, name, password, role));
        } else if (existing.get().role() != role) {
            throw new IllegalStateException("The configured username for " + name + " already has a different staff role");
        }
    }
}
