
package com.examplatform.service;

import com.examplatform.dto.admin.AdminProfileResponse;
import com.examplatform.dto.admin.ChangeAdminPasswordRequest;
import com.examplatform.dto.admin.UpdateAdminProfileRequest;
import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminAccountServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    private AdminAccountService service;

    private AppUser admin;

    private Authentication authentication;

    @BeforeEach
    void setUp() {

        service = new AdminAccountService(
                userRepository,
                passwordEncoder
        );

        admin = new AppUser();

        admin.setFullName("Admin");
        admin.setEmail("admin@example.com");
        admin.setPassword("existing-bcrypt-hash");
        admin.setRole(Role.ADMIN);
        admin.setEnabled(true);

        authentication =
                new UsernamePasswordAuthenticationToken(
                        "admin@example.com",
                        null,
                        List.of(
                                new SimpleGrantedAuthority(
                                        "ROLE_ADMIN"
                                )
                        )
                );
    }

    private void mockAdminLookup() {

        when(userRepository.findByEmailIgnoreCase(
                "admin@example.com"
        )).thenReturn(Optional.of(admin));
    }

    @Test
    void shouldRetrieveAdminProfile() {

        mockAdminLookup();

        AdminProfileResponse response =
                service.getProfile(authentication);

        assertEquals(
                "Admin",
                response.fullName()
        );

        assertEquals(
                "admin@example.com",
                response.email()
        );

        assertEquals(
                Role.ADMIN,
                response.role()
        );

        assertTrue(response.enabled());
    }

    @Test
    void shouldRejectUnauthenticatedRequests() {

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.getProfile(null)
                );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );

        verifyNoInteractions(userRepository);
    }

    @Test
    void shouldRejectNonAdminUsers() {

        admin.setRole(Role.STUDENT);

        mockAdminLookup();

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.getProfile(authentication)
                );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectDisabledAdminAccount() {

        admin.setEnabled(false);

        mockAdminLookup();

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.getProfile(authentication)
                );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldUpdateAdminProfile() {

        mockAdminLookup();

        when(userRepository.existsByEmailIgnoreCase(
                "newadmin@example.com"
        )).thenReturn(false);

        when(userRepository.saveAndFlush(admin))
                .thenReturn(admin);

        UpdateAdminProfileRequest request =
                new UpdateAdminProfileRequest(
                        "Admin Manager",
                        "NewAdmin@Example.com"
                );

        AdminProfileResponse response =
                service.updateProfile(
                        authentication,
                        request
                );

        assertEquals(
                "Admin Manager",
                response.fullName()
        );

        assertEquals(
                "newadmin@example.com",
                response.email()
        );

        verify(userRepository).saveAndFlush(admin);
    }

    @Test
    void shouldRejectDuplicateEmail() {

        mockAdminLookup();

        when(userRepository.existsByEmailIgnoreCase(
                "taken@example.com"
        )).thenReturn(true);

        UpdateAdminProfileRequest request =
                new UpdateAdminProfileRequest(
                        "Admin Manager",
                        "taken@example.com"
                );

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.updateProfile(
                                authentication,
                                request
                        )
                );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );

        verify(userRepository, never())
                .saveAndFlush(any());
    }

    @Test
    void shouldRejectIncorrectCurrentPassword() {

        mockAdminLookup();

        when(passwordEncoder.matches(
                "incorrect-password",
                admin.getPassword()
        )).thenReturn(false);

        ChangeAdminPasswordRequest request =
                new ChangeAdminPasswordRequest(
                        "incorrect-password",
                        "NewPassword123!"
                );

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.changePassword(
                                authentication,
                                request
                        )
                );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );

        verify(passwordEncoder, never())
                .encode(anyString());
    }

    @Test
    void shouldRejectReusingCurrentPassword() {

        mockAdminLookup();

        when(passwordEncoder.matches(
                "CurrentPassword123!",
                admin.getPassword()
        )).thenReturn(true);

        ChangeAdminPasswordRequest request =
                new ChangeAdminPasswordRequest(
                        "CurrentPassword123!",
                        "CurrentPassword123!"
                );

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.changePassword(
                                authentication,
                                request
                        )
                );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );

        verify(passwordEncoder, never())
                .encode(anyString());
    }

    @Test
    void shouldChangePasswordSuccessfully() {

        mockAdminLookup();

        when(passwordEncoder.matches(
                "CurrentPassword123!",
                "existing-bcrypt-hash"
        )).thenReturn(true);

        when(passwordEncoder.matches(
                "NewPassword123!",
                "existing-bcrypt-hash"
        )).thenReturn(false);

        when(passwordEncoder.encode(
                "NewPassword123!"
        )).thenReturn("new-bcrypt-hash");

        ChangeAdminPasswordRequest request =
                new ChangeAdminPasswordRequest(
                        "CurrentPassword123!",
                        "NewPassword123!"
                );

        service.changePassword(
                authentication,
                request
        );

        assertEquals(
                "new-bcrypt-hash",
                admin.getPassword()
        );

        verify(userRepository)
                .saveAndFlush(admin);
    }

    @Test
    void shouldRejectPasswordsExceedingBcryptLimit() {

        mockAdminLookup();

        when(passwordEncoder.matches(
                "CurrentPassword123!",
                admin.getPassword()
        )).thenReturn(true);

        String oversizedPassword = "A".repeat(73);

        ChangeAdminPasswordRequest request =
                new ChangeAdminPasswordRequest(
                        "CurrentPassword123!",
                        oversizedPassword
                );

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.changePassword(
                                authentication,
                                request
                        )
                );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );

        verify(passwordEncoder, never())
                .encode(anyString());
    }
}
