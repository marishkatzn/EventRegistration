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
    @Value("${BOOTSTRAP_ORGANIZER_USERNAME:}") private String username;
    @Value("${BOOTSTRAP_ORGANIZER_PASSWORD:}") private String password;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        jdbc.execute("SELECT pg_advisory_xact_lock(62575103)");
        String account = username.strip().toLowerCase(Locale.ROOT);
        if (!account.isEmpty() && !password.isEmpty() && account.matches("[a-z0-9._-]{3,40}")
                && !SecurityConfig.isDemoAccount(account)
                && accounts.list().stream().noneMatch(staff -> staff.username().equals(account))) {
            accounts.create(new StaffAccountService.Create(account, "Organizer", password, StaffRole.ORGANIZER));
        }
        var productionOrganizer = accounts.list().stream().anyMatch(staff ->
                staff.active() && staff.role() == StaffRole.ORGANIZER && !SecurityConfig.isDemoAccount(staff.username()));
        if (!productionOrganizer) throw new IllegalStateException("Configure a non-demo active Organizer before production startup");
    }
}
