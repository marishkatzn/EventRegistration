package com.eventregistration.backend.staff;

import com.eventregistration.backend.event.*;
import com.eventregistration.backend.registration.*;
import com.eventregistration.backend.staff.dto.AttendeeList;
import com.eventregistration.backend.staff.dto.AttendeeList.Attendee;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import static com.eventregistration.backend.config.TimeConfig.MANILA;
import static com.eventregistration.backend.registration.RegistrationStatus.*;

@Service
@RequiredArgsConstructor
public class AttendeeService {
    private static final DateTimeFormatter CSV_DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd hh:mm:ss a z", Locale.US)
            .withZone(MANILA);
    private final EventService events;
    private final RegistrationRepository registrations;

    @Transactional(readOnly = true)
    public AttendeeList list(UUID eventId, String search) {
        var event = events.get(eventId);
        var rows = registrations.findByEventIdOrderByRegisteredAtDesc(eventId);
        var query = search.strip().toLowerCase(Locale.ROOT);
        var matches = rows.stream()
                .filter(row -> row.getFullName().toLowerCase(Locale.ROOT).contains(query)
                        || row.getTicketCode().toLowerCase(Locale.ROOT).contains(query))
                .map(row -> attendee(row, null)).toList();
        return summary(event, rows, matches);
    }

    @Transactional(readOnly = true)
    public AttendeeList waitlist(UUID eventId) {
        var event = events.get(eventId);
        var rows = registrations.findByEventIdOrderByRegisteredAtDesc(eventId);
        var queue = rows.stream().filter(row -> row.getStatus() == WAITLISTED)
                .sorted(Comparator.comparing(Registration::getRegisteredAt)
                        .thenComparing(row -> row.getId().toString())).toList();
        List<Attendee> attendees = new ArrayList<>();
        for (int i = 0; i < queue.size(); i++) attendees.add(attendee(queue.get(i), i + 1));
        return summary(event, rows, attendees);
    }

    private AttendeeList summary(Event event, List<Registration> rows, List<Attendee> attendees) {
        long registered = rows.stream().filter(row -> EventService.ACTIVE.contains(row.getStatus())).count();
        long checkedIn = rows.stream().filter(row -> row.getStatus() == CHECKED_IN).count();
        return new AttendeeList(event.getCapacity(), registered, checkedIn, attendees);
    }

    private Attendee attendee(Registration row, Integer position) {
        return new Attendee(row.getFullName(), row.getEmail(), row.getMobile(), row.getTicketCode(),
                row.getRegisteredAt(), row.getStatus(), row.getCheckedInAt(),
                staffName(row.getCheckedInBy()), position, staffName(row.getPromotedBy()));
    }

    private static String staffName(StaffUser staff) { return staff == null ? null : staff.getName(); }

    public record Csv(String filename, String content) {}

    @Transactional(readOnly = true)
    public Csv export(UUID eventId) {
        var event = events.get(eventId);
        var rows = registrations.findByEventIdOrderByRegisteredAtDesc(eventId);
        var csv = new StringBuilder("\uFEFFFull Name,Email,Mobile Number,Ticket Code,Registration Status,Registered At,Checked In At,Checked In By,Promoted By\r\n");
        for (var row : rows) {
            csv.append(java.util.stream.Stream.of(row.getFullName(), row.getEmail(), row.getMobile(),
                    row.getTicketCode(), row.getStatus().name(), format(row.getRegisteredAt()),
                    format(row.getCheckedInAt()), Objects.toString(staffName(row.getCheckedInBy()), ""),
                    Objects.toString(staffName(row.getPromotedBy()), ""))
                    .map(AttendeeService::cell).collect(Collectors.joining(","))).append("\r\n");
        }
        String name = event.getTitle().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-|-$", "");
        return new Csv((name.isBlank() ? "event" : name) + "-attendees.csv", csv.toString());
    }

    static String cell(String value) {
        String clean = value.stripLeading();
        if ((!clean.isEmpty() && "=+-@".indexOf(clean.charAt(0)) >= 0)
                || value.startsWith("\t") || value.startsWith("\r") || value.startsWith("\n")) {
            value = "'" + value;
        }
        return "\"" + value.replace("\"", "\"\"") + "\"";
    }

    private String format(Instant at) { return at == null ? "" : CSV_DATE.format(at); }
}
