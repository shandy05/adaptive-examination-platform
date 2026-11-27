
package com.examplatform.repository;

import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<AppUser, Long> {

    Optional<AppUser> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    long countByRole(Role role);

    List<AppUser> findByRoleAndEnabledTrueOrderByFullNameAsc(
            Role role);

    // Lock active administrator records during account
    // modifications to protect the last active admin.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<AppUser> findByRoleAndEnabledTrueOrderByIdAsc(
            Role role);
}
