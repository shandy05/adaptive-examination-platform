
package com.examplatform.service;

import com.examplatform.dto.auth.AuthResponse;
import com.examplatform.dto.auth.LoginRequest;
import com.examplatform.dto.auth.LoginResponse;
import com.examplatform.dto.auth.RegisterRequest;
import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;
import com.examplatform.security.JwtService;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @InjectMocks
    private AuthService authService;

    @Test
    void registerShouldCreateStudentAccount() {

        RegisterRequest request = new RegisterRequest(
                "Test Student",
                "TEST@example.com",
                "password123");

        when(userRepository.existsByEmailIgnoreCase("test@example.com"))
                .thenReturn(false);

        when(passwordEncoder.encode("password123"))
                .thenReturn("encoded-password");

        when(userRepository.save(any(AppUser.class)))
                .thenAnswer(invocation -> {
                    AppUser user = invocation.getArgument(0);
                    setUserId(user, 1L);
                    return user;
                });

        AuthResponse response = authService.register(request);

        assertNotNull(response);
        assertEquals(1L, response.id());
        assertEquals("Test Student", response.fullName());
        assertEquals("test@example.com", response.email());
        assertEquals("STUDENT", response.role());

        verify(passwordEncoder).encode("password123");
        verify(userRepository).save(any(AppUser.class));
    }

    @Test
    void registerShouldRejectNullRequest() {

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.register(null));

        verifyNoInteractions(userRepository, passwordEncoder);
    }

    @Test
    void registerShouldRejectBlankFullName() {

        RegisterRequest request = new RegisterRequest(
                "   ",
                "student@example.com",
                "password123");

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.register(request));
    }

    @Test
    void registerShouldRejectShortFullName() {

        RegisterRequest request = new RegisterRequest(
                "A",
                "student@example.com",
                "password123");

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.register(request));
    }

    @Test
    void registerShouldRejectInvalidEmail() {

        RegisterRequest request = new RegisterRequest(
                "Test Student",
                "invalid-email",
                "password123");

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.register(request));
    }

    @Test
    void registerShouldRejectPasswordShorterThanEightCharacters() {

        RegisterRequest request = new RegisterRequest(
                "Test Student",
                "student@example.com",
                "short");

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.register(request));
    }

    @Test
    void registerShouldRejectPasswordLongerThan72Utf8Bytes() {

        String password = "é".repeat(37);

        assertTrue(
                password.getBytes(StandardCharsets.UTF_8).length > 72);

        RegisterRequest request = new RegisterRequest(
                "Test Student",
                "student@example.com",
                password);

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.register(request));

        verifyNoInteractions(passwordEncoder);
    }

    @Test
    void registerShouldAcceptPasswordOfExactly72Utf8Bytes() {

        String password = "é".repeat(36);

        assertEquals(
                72,
                password.getBytes(StandardCharsets.UTF_8).length);

        RegisterRequest request = new RegisterRequest(
                "Test Student",
                "student@example.com",
                password);

        when(userRepository.existsByEmailIgnoreCase("student@example.com"))
                .thenReturn(false);

        when(passwordEncoder.encode(password))
                .thenReturn("encoded-password");

        when(userRepository.save(any(AppUser.class)))
                .thenAnswer(invocation -> {
                    AppUser user = invocation.getArgument(0);
                    setUserId(user, 1L);
                    return user;
                });

        AuthResponse response = authService.register(request);

        assertNotNull(response);
        assertEquals("student@example.com", response.email());

        verify(passwordEncoder).encode(password);
    }

    @Test
    void registerShouldRejectDuplicateEmail() {

        RegisterRequest request = new RegisterRequest(
                "Test Student",
                "student@example.com",
                "password123");

        when(userRepository.existsByEmailIgnoreCase("student@example.com"))
                .thenReturn(true);

        assertThrows(
                IllegalArgumentException.class,
                () -> authService.register(request));

        verify(userRepository, never()).save(any(AppUser.class));
        verifyNoInteractions(passwordEncoder);
    }

    @Test
    void loginShouldReturnTokenForValidCredentials() {

        AppUser user = createStudent();

        LoginRequest request = new LoginRequest(
                "STUDENT@example.com",
                "password123");

        when(userRepository.findByEmailIgnoreCase("student@example.com"))
                .thenReturn(Optional.of(user));

        when(passwordEncoder.matches("password123", "encoded-password"))
                .thenReturn(true);

        when(jwtService.generateToken(user))
                .thenReturn("test-jwt-token");

        LoginResponse response = authService.login(request);

        assertNotNull(response);
        assertEquals(1L, response.id());
        assertEquals("Test Student", response.fullName());
        assertEquals("student@example.com", response.email());
        assertEquals("STUDENT", response.role());
        assertEquals("test-jwt-token", response.accessToken());
        assertEquals("Bearer", response.tokenType());
        assertEquals(86400, response.expiresIn());

        verify(jwtService).generateToken(user);
    }

    @Test
    void loginShouldRejectNullRequest() {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(null));

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode());

        verifyNoInteractions(userRepository, passwordEncoder, jwtService);
    }

    @Test
    void loginShouldRejectUnknownEmail() {

        LoginRequest request = new LoginRequest(
                "unknown@example.com",
                "password123");

        when(userRepository.findByEmailIgnoreCase("unknown@example.com"))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(request));

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode());

        verifyNoInteractions(passwordEncoder, jwtService);
    }

    @Test
    void loginShouldRejectIncorrectPassword() {

        AppUser user = createStudent();

        LoginRequest request = new LoginRequest(
                "student@example.com",
                "wrong-password");

        when(userRepository.findByEmailIgnoreCase("student@example.com"))
                .thenReturn(Optional.of(user));

        when(passwordEncoder.matches(
                "wrong-password",
                "encoded-password"))
                .thenReturn(false);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(request));

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode());

        verifyNoInteractions(jwtService);
    }

    @Test
    void loginShouldRejectDisabledAccount() {

        AppUser user = createStudent();
        user.setEnabled(false);

        LoginRequest request = new LoginRequest(
                "student@example.com",
                "password123");

        when(userRepository.findByEmailIgnoreCase("student@example.com"))
                .thenReturn(Optional.of(user));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> authService.login(request));

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode());

        verifyNoInteractions(passwordEncoder, jwtService);
    }

    private AppUser createStudent() {

        AppUser user = new AppUser();

        setUserId(user, 1L);
        user.setFullName("Test Student");
        user.setEmail("student@example.com");
        user.setPassword("encoded-password");
        user.setRole(Role.STUDENT);
        user.setEnabled(true);

        return user;
    }

    private void setUserId(AppUser user, Long id) {

        try {
            Field field = AppUser.class.getDeclaredField("id");
            field.setAccessible(true);
            field.set(user, id);

        } catch (ReflectiveOperationException exception) {
            throw new IllegalStateException(
                    "Could not assign test user ID",
                    exception);
        }
    }
}
