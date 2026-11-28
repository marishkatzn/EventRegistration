package com.eventregistration.backend.dashboard;

import com.eventregistration.backend.event.EventRepository;
import com.eventregistration.backend.event.dto.EventResponse;
import com.eventregistration.backend.registration.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.util.List;
import static com.eventregistration.backend.registration.RegistrationStatus.*;

@Service
@RequiredArgsConstructor
public class DashboardService {
    private final EventRepository events;
    private final RegistrationRepository registrations;
    private final Clock clock;

    public record Statistics(EventResponse event, long confirmed, long checkedIn,
                             long waitlisted, long cancelled, Long noShows, boolean ended) {}

    @Transactional(readOnly = true)
    public List<Statistics> overview() {
        var now = clock.instant();
        return events.findAllByOrderByStartsAtDesc().stream().map(event -> {
            var id = event.getId();
            var counts = new java.util.EnumMap<RegistrationStatus, Long>(RegistrationStatus.class);
            registrations.countStatuses(id).forEach(row -> counts.put(row.getStatus(), row.getTotal()));
            long confirmed = counts.getOrDefault(CONFIRMED, 0L);
            long checkedIn = counts.getOrDefault(CHECKED_IN, 0L);
            return new Statistics(EventResponse.from(event, confirmed + checkedIn, now), confirmed, checkedIn,
                    counts.getOrDefault(WAITLISTED, 0L), counts.getOrDefault(CANCELLED, 0L),
                    now.isBefore(event.getStartsAt()) ? null : confirmed, !event.getEndsAt().isAfter(now));
        }).toList();
    }
}
