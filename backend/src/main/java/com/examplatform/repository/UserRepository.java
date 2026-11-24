
package com.examplatform.repository;

import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<AppUser, Long> {

    Optional<AppUser> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    long countByRole(Role role);

    List<AppUser> findByRoleAndEnabledTrueOrderByFullNameAsc(Role role);
}
