package com.eventregistration;

import com.eventregistration.backend.BackendApplication;
import com.jayway.jsonpath.JsonPath;
import com.eventregistration.backend.staff.StaffRepository;
import com.eventregistration.backend.staff.StaffUser;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import com.eventregistration.backend.event.EventRepository;
import com.eventregistration.backend.registration.RegistrationRepository;
import java.util.Optional;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(classes = BackendApplication.class, properties = {
        "spring.autoconfigure.exclude=org.springframework.boot.jdbc.autoconfigure.DataSourceAutoConfiguration,"
                + "org.springframework.boot.hibernate.autoconfigure.HibernateJpaAutoConfiguration,"
                + "org.springframework.boot.flyway.autoconfigure.FlywayAutoConfiguration"
})
@AutoConfigureMockMvc
class BackendApplicationTests {
    @Autowired MockMvc http;
    @Autowired PasswordEncoder passwords;
    @MockitoBean StaffRepository staff;
    @MockitoBean org.springframework.jdbc.core.JdbcTemplate jdbc;
    @MockitoBean EventRepository events;
    @MockitoBean RegistrationRepository registrations;

    @Test
    void staffSessionRequiresAuthenticationAndCsrf() throws Exception {
        http.perform(get("/api/staff/events")).andExpect(status().isUnauthorized());
        var csrfResponse = http.perform(get("/api/auth/csrf")).andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isString()).andReturn();
        var csrfSession = (MockHttpSession) csrfResponse.getRequest().getSession(false);
        var csrfBody = JsonPath.parse(csrfResponse.getResponse().getContentAsString());
        http.perform(post("/api/auth/login")).andExpect(status().isForbidden());

        var user = mock(StaffUser.class);
        when(user.getUsername()).thenReturn("staff");
        when(user.getPasswordHash()).thenReturn(passwords.encode("test-password"));
        when(user.getRole()).thenReturn("ORGANIZER");
        when(user.isActive()).thenReturn(true);
        when(staff.findByUsername("staff")).thenReturn(Optional.of(user));
        var login = http.perform(post("/api/auth/login").session(csrfSession)
                        .header(csrfBody.<String>read("$.headerName"), csrfBody.<String>read("$.token"))
                        .param("username", "staff").param("password", "test-password"))
                .andExpect(status().isNoContent()).andReturn();
        var session = (MockHttpSession) login.getRequest().getSession(false);
        http.perform(get("/api/auth/session").session(session)).andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("staff"));
        http.perform(post("/api/auth/logout").session(session).with(csrf()))
                .andExpect(status().isNoContent());
        http.perform(get("/api/auth/session")).andExpect(status().isUnauthorized());
    }

    @Test
    void registrationReturnsFieldErrorsAndFailedLookupReturnsNoTicket() throws Exception {
        http.perform(post("/api/events/7d019d77-abf6-40f0-a319-a1859033b90a/registrations")
                        .with(csrf()).contentType("application/json")
                        .content("""
                                {"fullName":"Example Attendee","email":"invalid","mobile":"0917123456"}
                                """))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fields.email").isString())
                .andExpect(jsonPath("$.fields.mobile").isString());

        http.perform(post("/api/tickets/lookup").with(csrf()).contentType("application/json")
                        .content("""
                                {"ticketCode":"BAD","email":"test@example.com"}
                                """))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.message").value("Ticket not found"))
                .andExpect(jsonPath("$.attendeeName").doesNotExist());
    }
}
