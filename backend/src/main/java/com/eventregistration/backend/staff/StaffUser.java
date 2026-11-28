package com.eventregistration.backend.staff;

import jakarta.persistence.*;
import lombok.Getter;
import java.util.UUID;

@Entity
@Table(name = "staff_users")
@Getter
public class StaffUser {
    @Id private UUID id;
    private String name;
    private String username;
    private String passwordHash;
    private String role;
    private boolean active;
    private long securityVersion;

    protected StaffUser() {}
}
