package com.examplatform.dto;

import com.examplatform.enums.Role;

import java.time.LocalDateTime;

public class UserManagementResponse {

    private final Long id;
    private final String fullName;
    private final String email;
    private final Role role;
    private final boolean enabled;
    private final LocalDateTime createdAt;

    public UserManagementResponse(
            Long id,
            String fullName,
            String email,
            Role role,
            boolean enabled,
            LocalDateTime createdAt) {

        this.id = id;
        this.fullName = fullName;
        this.email = email;
        this.role = role;
        this.enabled = enabled;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public String getFullName() {
        return fullName;
    }

    public String getEmail() {
        return email;
    }

    public Role getRole() {
        return role;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}