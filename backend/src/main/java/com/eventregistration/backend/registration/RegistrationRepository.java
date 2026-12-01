package com.eventregistration.backend.registration;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import java.util.*;

public interface RegistrationRepository extends JpaRepository<Registration, UUID> {
    long countByEventIdAndStatusIn(UUID eventId, Collection<RegistrationStatus> statuses);
    boolean existsByEventIdAndEmailAndStatusIn(UUID eventId, String email, Collection<RegistrationStatus> statuses);
    Optional<Registration> findByTicketCodeAndEmail(String code, String email);

    @Query("select r.event.id from Registration r where r.ticketCode = :code and r.email = :email")
    Optional<UUID> findOwnedEventId(String code, String email);
    List<Registration> findByEventIdAndStatusOrderByRegisteredAtAscIdAsc(UUID eventId, RegistrationStatus status);
    Optional<Registration> findFirstByEventIdAndStatusOrderByRegisteredAtAscIdAsc(UUID eventId, RegistrationStatus status);
    @EntityGraph(attributePaths = {"checkedInBy", "promotedBy"})
    List<Registration> findByEventIdOrderByRegisteredAtDesc(UUID eventId);

    interface StatusCount {
        RegistrationStatus getStatus();
        long getTotal();
    }

    @Query("select r.status as status, count(r) as total from Registration r where r.event.id = :id group by r.status")
    List<StatusCount> countStatuses(UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Registration> findByEventIdAndTicketCode(UUID eventId, String ticketCode);
}
