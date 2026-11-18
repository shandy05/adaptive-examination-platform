
package com.examplatform.dto.auth;

public record LoginRequest(
        String email,
        String password) {
}
