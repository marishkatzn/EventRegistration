package com.eventregistration.backend.registration;

import com.eventregistration.backend.event.Event;
import com.eventregistration.backend.staff.StaffUser;
import jakarta.persistence.*;
import lombok.Getter;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "registrations")
@Getter
public class Registration {
    @Id private UUID id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) private Event event;
    private String fullName;
    private String email;
    private String mobile;
    private String ticketCode;
    @Enumerated(EnumType.STRING) private RegistrationStatus status;
    private Instant registeredAt;
    private Instant checkedInAt;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "checked_in_by")
    private StaffUser checkedInBy;

    private Instant cancelledAt;
    private Instant promotedAt;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "promoted_by")
    private StaffUser promotedBy;

    protected Registration() {}

    public Registration(Event event, String fullName, String email, String mobile, String ticketCode,
                        Instant registeredAt) {
        this(event, fullName, email, mobile, ticketCode, registeredAt, RegistrationStatus.CONFIRMED);
    }

    Registration(Event event, String fullName, String email, String mobile, String ticketCode,
                 Instant registeredAt, RegistrationStatus status) {
        this.id = UUID.randomUUID();
        this.event = event;
        this.fullName = fullName;
        this.email = email;
        this.mobile = mobile;
        this.ticketCode = ticketCode;
        this.registeredAt = registeredAt;
        this.status = status;
    }

    void cancel(Instant at) {
        status = RegistrationStatus.CANCELLED;
        cancelledAt = at;
    }

    void promote(Instant at, StaffUser staff) {
        status = RegistrationStatus.CONFIRMED;
        promotedAt = at;
        promotedBy = staff;
    }

    public void undoCheckIn() {
        if (status != RegistrationStatus.CHECKED_IN) throw new IllegalStateException("Registration is not checked in");
        status = RegistrationStatus.CONFIRMED;
        checkedInAt = null;
        checkedInBy = null;
    }

    public void checkIn(Instant at, StaffUser staff) {
        if (status != RegistrationStatus.CONFIRMED) {
            throw new IllegalStateException("Only confirmed registrations can check in");
        }
        checkedInAt = at;
        checkedInBy = staff;
        status = RegistrationStatus.CHECKED_IN;
    }
}
