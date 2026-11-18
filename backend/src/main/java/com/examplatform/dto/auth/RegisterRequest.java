
package com.examplatform.dto.auth;

public record RegisterRequest(
        String fullName,
        String email,
        String password) {
}
