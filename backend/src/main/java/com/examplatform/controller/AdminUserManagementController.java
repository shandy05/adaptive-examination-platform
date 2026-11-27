
package com.examplatform.controller;

import com.examplatform.dto.UserManagementResponse;
import com.examplatform.dto.admin.UpdateUserRoleRequest;
import com.examplatform.dto.admin.UpdateUserStatusRequest;
import com.examplatform.service.AdminUserManagementService;

import jakarta.validation.Valid;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
public class AdminUserManagementController {

    private final AdminUserManagementService service;

    public AdminUserManagementController(
            AdminUserManagementService service) {
        this.service = service;
    }

    @PatchMapping("/{userId}/role")
    public UserManagementResponse updateRole(
            @PathVariable Long userId,
            @Valid @RequestBody UpdateUserRoleRequest request,
            Authentication authentication) {
        return service.updateRole(
                userId,
                request,
                authentication);
    }

    @PatchMapping("/{userId}/status")
    public UserManagementResponse updateStatus(
            @PathVariable Long userId,
            @Valid @RequestBody UpdateUserStatusRequest request,
            Authentication authentication) {
        return service.updateStatus(
                userId,
                request,
                authentication);
    }
}
