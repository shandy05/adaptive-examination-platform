
package com.examplatform.dto.auth;

public record LoginResponse(
        Long id,
        String fullName,
        String email,
        String role,
        String accessToken,
        String tokenType,
        long expiresIn) {
}
