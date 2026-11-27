
package com.examplatform.service;

import com.examplatform.dto.admin.AdminProfileResponse;
import com.examplatform.dto.admin.ChangeAdminPasswordRequest;
import com.examplatform.dto.admin.UpdateAdminProfileRequest;
import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

@Service
public class AdminAccountService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public AdminAccountService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public AdminProfileResponse getProfile(
            Authentication authentication
    ) {
        AppUser admin = requireAdmin(authentication);

        return toResponse(admin);
    }

    @Transactional
    public AdminProfileResponse updateProfile(
            Authentication authentication,
            UpdateAdminProfileRequest request
    ) {
        AppUser admin = requireAdmin(authentication);

        String fullName = request.fullName().trim();

        String email = request.email()
                .trim()
                .toLowerCase(Locale.ROOT);

        if (fullName.length() < 2) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Full name must contain at least 2 characters"
            );
        }

        if (!admin.getEmail().equalsIgnoreCase(email)
                && userRepository.existsByEmailIgnoreCase(email)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email address is already registered"
            );
        }

        admin.setFullName(fullName);
        admin.setEmail(email);

        AppUser updatedAdmin =
                userRepository.saveAndFlush(admin);

        return toResponse(updatedAdmin);
    }

    @Transactional
    public void changePassword(
            Authentication authentication,
            ChangeAdminPasswordRequest request
    ) {
        AppUser admin = requireAdmin(authentication);

        // Verify the current password before making changes.
        if (!passwordEncoder.matches(
                request.currentPassword(),
                admin.getPassword()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Current password is incorrect"
            );
        }

        String newPassword = request.newPassword();

        // BCrypt processes a maximum of 72 bytes.
        if (newPassword
                .getBytes(StandardCharsets.UTF_8)
                .length > 72) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "New password must not exceed 72 UTF-8 bytes"
            );
        }

        // Prevent reuse of the current password.
        if (passwordEncoder.matches(
                newPassword,
                admin.getPassword()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "New password must differ from current password"
            );
        }

        // Hash the replacement password.
        String encodedPassword =
                passwordEncoder.encode(newPassword);

        admin.setPassword(encodedPassword);

        // SECURITY:
        // Increment the token version so previously
        // issued JWTs can no longer authenticate.
        //
        // JWT generation includes tokenVersion.
        // JwtAuthenticationFilter compares it with
        // the current version from PostgreSQL.
        //
        // Both changes are saved in one transaction.
        admin.incrementTokenVersion();

        userRepository.saveAndFlush(admin);
    }

    private AppUser requireAdmin(
            Authentication authentication
    ) {
        if (authentication == null
                || !authentication.isAuthenticated()) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        AppUser user = userRepository
                .findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Invalid session"
                ));

        if (!user.isEnabled()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Account is disabled"
            );
        }

        if (user.getRole() != Role.ADMIN) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Administrator access required"
            );
        }

        return user;
    }

    private AdminProfileResponse toResponse(AppUser user) {
        return new AdminProfileResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.isEnabled()
        );
    }
}
