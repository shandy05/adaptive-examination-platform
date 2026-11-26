
package com.examplatform.controller;

import com.examplatform.dto.auth.AuthResponse;
import com.examplatform.dto.auth.LoginRequest;
import com.examplatform.dto.auth.LoginResponse;
import com.examplatform.dto.auth.RegisterRequest;

import com.examplatform.service.AuthRateLimitService;
import com.examplatform.service.AuthService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AuthRateLimitService rateLimitService;

    public AuthController(
            AuthService authService,
            AuthRateLimitService rateLimitService) {

        this.authService = authService;
        this.rateLimitService = rateLimitService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletRequest httpRequest) {

        rateLimitService.recordRegistrationRequest(
                httpRequest);

        try {
            AuthResponse response = authService.register(request);

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(response);

        } catch (IllegalArgumentException exception) {

            return ResponseEntity.badRequest()
                    .body(Map.of(
                            "error",
                            exception.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
            @Valid @RequestBody LoginRequest request) {

        // Reserve an attempt before password verification.
        // This also limits concurrent login requests.
        rateLimitService.recordLoginAttempt(
                request.email());

        LoginResponse response = authService.login(request);

        // Successful authentication resets the counter.
        rateLimitService.clearLoginAttempts(
                request.email());

        return ResponseEntity.ok(response);
    }
}
