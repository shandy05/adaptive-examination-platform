
package com.examplatform.controller;

import com.examplatform.dto.StudentSummaryResponse;
import com.examplatform.dto.UserManagementResponse;
import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/users")
public class UserController {

        private final UserRepository userRepository;

        public UserController(UserRepository userRepository) {
                this.userRepository = userRepository;
        }

        @GetMapping("/me")
        public Map<String, Object> getCurrentUser(
                        Authentication authentication) {

                AppUser user = userRepository
                                .findByEmailIgnoreCase(authentication.getName())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "User not found"));

                return Map.of(
                                "id", user.getId(),
                                "fullName", user.getFullName(),
                                "email", user.getEmail(),
                                "role", user.getRole().name());
        }

        @GetMapping("/students")
        @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
        public List<StudentSummaryResponse> getEnabledStudents() {

                return userRepository
                                .findByRoleAndEnabledTrueOrderByFullNameAsc(
                                                Role.STUDENT)
                                .stream()
                                .map(student -> new StudentSummaryResponse(
                                                student.getId(),
                                                student.getFullName(),
                                                student.getEmail()))
                                .toList();
        }

        @GetMapping
        @PreAuthorize("hasRole('ADMIN')")
        public List<UserManagementResponse> getAllUsers() {

                return userRepository.findAll()
                                .stream()
                                .map(user -> new UserManagementResponse(
                                                user.getId(),
                                                user.getFullName(),
                                                user.getEmail(),
                                                user.getRole(),
                                                user.isEnabled(),
                                                user.getCreatedAt()))
                                .toList();
        }
}
