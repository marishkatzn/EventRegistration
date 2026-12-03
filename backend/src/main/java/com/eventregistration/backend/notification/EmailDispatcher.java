package com.eventregistration.backend.notification;

import com.eventregistration.backend.ticket.TicketService;
import jakarta.mail.MessagingException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.*;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import static com.eventregistration.backend.config.TimeConfig.MANILA;

@Component
@ConditionalOnProperty(name = "MAIL_ENABLED", havingValue = "true")
@Slf4j
public class EmailDispatcher {
    private static final DateTimeFormatter DISPLAY = DateTimeFormatter.ofPattern("EEE, MMM d, yyyy 'at' h:mm a", Locale.US)
            .withZone(MANILA);
    private final JdbcTemplate jdbc;
    private final JavaMailSender mail;
    private final String from;
    private final String link;
    private final String template;

    private record Job(UUID id, UUID registrationId, String kind, int attempt) {}
    private record Details(String email, String name, String code, String title, String venue, String start, String end) {}

    EmailDispatcher(JdbcTemplate jdbc, JavaMailSender mail, @Value("${MAIL_FROM}") String from,
                    @Value("${APP_FRONTEND_URL}") String frontend) throws IOException {
        this.jdbc = jdbc;
        this.mail = mail;
        this.from = from;
        var origin = URI.create(frontend);
        if (origin.getHost() == null || !List.of("https", "http").contains(origin.getScheme())
                || origin.getUserInfo() != null || origin.getQuery() != null || origin.getFragment() != null) {
            throw new IllegalArgumentException("Set APP_FRONTEND_URL to the trusted frontend origin");
        }
        this.link = frontend.replaceFirst("/+$", "") + "/tickets";
        this.template = new ClassPathResource("templates/ticket-confirmed.html").getContentAsString(StandardCharsets.UTF_8);
    }

    @Scheduled(fixedDelayString = "${MAIL_POLL_MS:5000}")
    public void sendPending() {
        jdbc.update("""
                UPDATE notification_outbox SET status='FAILED'
                WHERE status='SENDING' AND attempts>=5 AND next_attempt_at<=now()
                """);
        for (int i = 0; i < 10; i++) {
            var jobs = jdbc.query("""
                    WITH next_job AS (
                        SELECT id FROM notification_outbox
                        WHERE status IN ('PENDING','SENDING') AND next_attempt_at<=now() AND attempts<5
                        ORDER BY next_attempt_at,id LIMIT 1 FOR UPDATE SKIP LOCKED
                    )
                    UPDATE notification_outbox n SET status='SENDING',attempts=attempts+1,next_attempt_at=now()+interval '5 minutes'
                    FROM next_job WHERE n.id=next_job.id RETURNING n.id,n.registration_id,n.kind,n.attempts
                    """, (r, row) -> new Job(r.getObject("id", UUID.class), r.getObject("registration_id", UUID.class),
                    r.getString("kind"), r.getInt("attempts")));
            if (jobs.isEmpty()) return;
            deliver(jobs.getFirst());
        }
    }

    private void deliver(Job job) {
        try {
            var details = jdbc.query("""
                    SELECT r.email,r.full_name,r.ticket_code,e.title,e.venue,e.starts_at,e.ends_at
                    FROM registrations r JOIN events e ON e.id=r.event_id
                    WHERE r.id=? AND r.status IN ('CONFIRMED','CHECKED_IN')
                    """, (r, row) -> new Details(r.getString("email"), r.getString("full_name"),
                    r.getString("ticket_code"), r.getString("title"), r.getString("venue"),
                    DISPLAY.format(r.getObject("starts_at", OffsetDateTime.class)),
                    DISPLAY.format(r.getObject("ends_at", OffsetDateTime.class))), job.registrationId());
            if (details.isEmpty()) {
                finish(job, "SKIPPED");
                return;
            }
            send(details.getFirst(), job.kind());
            finish(job, "SENT");
        } catch (MessagingException | RuntimeException failure) {
            log.warn("Ticket notification {} failed on attempt {} ({})", job.id(), job.attempt(),
                    failure.getClass().getSimpleName());
            finish(job, job.attempt() >= 5 ? "FAILED" : "PENDING");
        }
    }

    private void finish(Job job, String status) {
        jdbc.update("""
                UPDATE notification_outbox SET status=?,next_attempt_at=now()+attempts*interval '1 minute'
                WHERE id=? AND attempts=? AND status='SENDING'
                """, status, job.id(), job.attempt());
    }

    private void send(Details d, String kind) throws MessagingException {
        String heading = kind.equals("PROMOTION") ? "Your waitlist spot is confirmed" : "Your registration is confirmed";
        var message = new MimeMessageHelper(mail.createMimeMessage(), true, StandardCharsets.UTF_8.name());
        message.setFrom(from);
        message.setTo(d.email());
        message.setSubject(heading);
        String ticketLink = link + "#code=" + d.code();
        String plain = heading + "\n" + d.name() + "\n" + d.title() + "\n" + d.start() + " – " + d.end()
                + " (Asia/Manila)\n" + d.venue() + "\nTicket code: " + d.code()
                + "\nShow the attached QR ticket at check-in. You can also retrieve your QR at " + ticketLink
                + " using your registration email.";
        String html = template.formatted(heading, escape(d.name()), escape(d.title()), escape(d.start()),
                escape(d.end()), escape(d.venue()), escape(d.code()), escape(ticketLink));
        message.setText(plain, html);
        var qr = new ByteArrayResource(TicketService.qrPng(d.code()));
        message.addInline("ticket-qr", qr, "image/png");
        message.addAttachment("ticket-qr.png", qr, "image/png");
        mail.send(message.getMimeMessage());
    }

    private String escape(String value) { return HtmlUtils.htmlEscape(value); }
}
