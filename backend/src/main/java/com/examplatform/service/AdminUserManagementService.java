
package com.examplatform.service;

import com.examplatform.dto.UserManagementResponse;
import com.examplatform.dto.admin.UpdateUserRoleRequest;
import com.examplatform.dto.admin.UpdateUserStatusRequest;
import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class AdminUserManagementService {

    private final UserRepository userRepository;

    public AdminUserManagementService(
            UserRepository userRepository) {

        this.userRepository = userRepository;
    }

    @Transactional
    public UserManagementResponse updateRole(
            Long userId,
            UpdateUserRoleRequest request,
            Authentication authentication) {

        List<AppUser> activeAdmins = lockActiveAdministrators();

        AppUser currentAdmin = requireAdmin(authentication);

        AppUser targetUser = findUser(userId);

        preventSelfModification(
                currentAdmin,
                targetUser);

        Role newRole = request.role();

        if (newRole == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A valid role is required");
        }

        /*
         * A request that does not change the role
         * must not revoke existing sessions.
         */
        if (targetUser.getRole() == newRole) {
            return toResponse(targetUser);
        }

        /*
         * Preserve the protection against removing
         * the last active administrator.
         */
        if (targetUser.getRole() == Role.ADMIN
                && targetUser.isEnabled()
                && newRole != Role.ADMIN
                && activeAdmins.size() <= 1) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot remove the last active administrator");
        }

        targetUser.setRole(newRole);

        /*
         * SECURITY:
         * A role change must invalidate JWTs issued
         * before the change.
         *
         * The next successful login produces a token
         * containing the updated token version and role.
         */
        targetUser.incrementTokenVersion();

        AppUser updated = userRepository.saveAndFlush(targetUser);

        return toResponse(updated);
    }

    @Transactional
    public UserManagementResponse updateStatus(
            Long userId,
            UpdateUserStatusRequest request,
            Authentication authentication) {

        List<AppUser> activeAdmins = lockActiveAdministrators();

        AppUser currentAdmin = requireAdmin(authentication);

        AppUser targetUser = findUser(userId);

        preventSelfModification(
                currentAdmin,
                targetUser);

        Boolean enabled = request.enabled();

        if (enabled == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Account status is required");
        }

        /*
         * An unchanged account status must not
         * revoke existing sessions.
         */
        if (targetUser.isEnabled() == enabled) {
            return toResponse(targetUser);
        }

        /*
         * Preserve the protection against disabling
         * the last active administrator.
         */
        if (targetUser.getRole() == Role.ADMIN
                && targetUser.isEnabled()
                && !enabled
                && activeAdmins.size() <= 1) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot disable the last active administrator");
        }

        targetUser.setEnabled(enabled);

        /*
         * SECURITY:
         * Revoke existing JWTs whenever an account's
         * enabled status changes.
         *
         * This prevents an old token from becoming
         * valid again after a disabled account is
         * subsequently re-enabled.
         *
         * Both updates are saved in one transaction.
         */
        targetUser.incrementTokenVersion();

        AppUser updated = userRepository.saveAndFlush(targetUser);

        return toResponse(updated);
    }

    private List<AppUser> lockActiveAdministrators() {

        return userRepository
                .findByRoleAndEnabledTrueOrderByIdAsc(
                        Role.ADMIN);
    }

    private AppUser requireAdmin(
            Authentication authentication) {

        if (authentication == null
                || !authentication.isAuthenticated()) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required");
        }

        AppUser admin = userRepository
                .findByEmailIgnoreCase(
                        authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Administrator session is invalid"));

        if (!admin.isEnabled()
                || admin.getRole() != Role.ADMIN) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Administrator access required");
        }

        return admin;
    }

    private AppUser findUser(Long userId) {

        return userRepository
                .findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"));
    }

    private void preventSelfModification(
            AppUser currentAdmin,
            AppUser targetUser) {

        if (currentAdmin.getId()
                .equals(targetUser.getId())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Administrators cannot modify their own role or account status");
        }
    }

    private UserManagementResponse toResponse(
            AppUser user) {

        return new UserManagementResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.isEnabled(),
                user.getCreatedAt());
    }
}
