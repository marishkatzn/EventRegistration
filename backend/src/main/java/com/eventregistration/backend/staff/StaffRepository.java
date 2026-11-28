package com.eventregistration.backend.staff;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;

public interface StaffRepository extends JpaRepository<StaffUser, UUID> {
    Optional<StaffUser> findByUsername(String username);
}
