
package com.examplatform.controller;

import com.examplatform.dto.admin.AdminProfileResponse;
import com.examplatform.dto.admin.ChangeAdminPasswordRequest;
import com.examplatform.dto.admin.UpdateAdminProfileRequest;
import com.examplatform.service.AdminAccountService;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/account")
@PreAuthorize("hasRole('ADMIN')")
public class AdminAccountController {

    private final AdminAccountService adminAccountService;

    public AdminAccountController(
            AdminAccountService adminAccountService) {
        this.adminAccountService = adminAccountService;
    }

    @GetMapping("/me")
    public AdminProfileResponse getProfile(
            Authentication authentication) {
        return adminAccountService.getProfile(authentication);
    }

    @PutMapping("/profile")
    public AdminProfileResponse updateProfile(
            Authentication authentication,
            @Valid @RequestBody UpdateAdminProfileRequest request) {
        return adminAccountService.updateProfile(
                authentication,
                request);
    }

    @PutMapping("/password")
    public ResponseEntity<Void> changePassword(
            Authentication authentication,
            @Valid @RequestBody ChangeAdminPasswordRequest request) {
        adminAccountService.changePassword(
                authentication,
                request);

        return ResponseEntity.noContent().build();
    }
}
