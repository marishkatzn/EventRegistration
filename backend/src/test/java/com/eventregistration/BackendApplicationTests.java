package com.eventregistration;

import com.eventregistration.backend.BackendApplication;
import com.eventregistration.backend.auth.StaffPrincipal;
import com.eventregistration.backend.event.Event;
import com.eventregistration.backend.registration.Registration;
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
import java.util.List;
import java.util.UUID;
import java.time.Instant;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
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

    @Test
    void doorStaffCanSelectAnEventAndCheckInAnAttendee() throws Exception {
        var door = mock(StaffUser.class);
        when(door.getUsername()).thenReturn("door-check-in");
        when(door.getPasswordHash()).thenReturn("unused-in-this-test");
        when(door.getRole()).thenReturn("DOOR_STAFF");
        when(door.isActive()).thenReturn(true);
        when(staff.findByUsername("door-check-in")).thenReturn(Optional.of(door));

        var eventId = UUID.randomUUID();
        var event = mock(Event.class);
        var now = Instant.now();
        when(event.getId()).thenReturn(eventId);
        when(event.getStartsAt()).thenReturn(now);
        when(events.findAllByOrderByStartsAtDesc()).thenReturn(List.of(event));
        when(events.lockById(eventId)).thenReturn(Optional.of(event));
        when(events.findById(eventId)).thenReturn(Optional.of(event));
        var registration = new Registration(event, "Demo Attendee", "attendee@example.com", "09171234567", "EVT-TEST", now);
        when(registrations.findByEventIdAndTicketCode(eventId, "EVT-TEST")).thenReturn(Optional.of(registration));
        var principal = user(new StaffPrincipal(door));

        http.perform(get("/api/staff/check-in/events").with(principal)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(eventId.toString()));
        http.perform(get("/api/staff/events/{id}/check-in/count", eventId).with(principal))
                .andExpect(status().isOk());
        http.perform(post("/api/staff/events/{id}/check-in", eventId).with(principal).with(csrf())
                        .contentType("application/json").content("{\"ticketCode\":\"EVT-TEST\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CHECKED_IN"))
                .andExpect(jsonPath("$.attendeeName").value("Demo Attendee"));
        http.perform(post("/api/staff/events/{id}/attendees/EVT-TEST/undo-check-in", eventId)
                        .with(principal).with(csrf())).andExpect(status().isForbidden());
    }
}
