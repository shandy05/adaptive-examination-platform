
package com.examplatform.entity;

import com.examplatform.enums.Role;

import jakarta.persistence.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String fullName;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String password;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Column(nullable = false)
    private boolean enabled = true;

    // Used to revoke previously issued JWTs.
    //
    // This column is introduced by Flyway V6.
    // Existing users receive token version 0.
    @Column(name = "token_version", nullable = false)
    private long tokenVersion = 0L;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public AppUser() {
    }

    public Long getId() {
        return id;
    }

    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        this.fullName = fullName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public Role getRole() {
        return role;
    }

    public void setRole(Role role) {
        this.role = role;
    }

    public boolean isEnabled() {
        return enabled;
    }

    public void setEnabled(boolean enabled) {
        this.enabled = enabled;
    }

    public long getTokenVersion() {
        return tokenVersion;
    }

    // Call after a successful password change
    // to invalidate JWTs issued with an older version.
    public void incrementTokenVersion() {
        this.tokenVersion = Math.addExact(
                this.tokenVersion,
                1L
        );
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
