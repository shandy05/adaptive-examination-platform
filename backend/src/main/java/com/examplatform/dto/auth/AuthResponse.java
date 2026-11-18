
package com.examplatform.dto.auth;

public record AuthResponse(
        Long id,
        String fullName,
        String email,
        String role,
        String message) {
}
