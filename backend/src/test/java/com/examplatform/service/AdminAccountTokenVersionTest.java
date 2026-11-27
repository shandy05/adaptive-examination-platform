
package com.examplatform.service;

import com.examplatform.dto.admin.ChangeAdminPasswordRequest;
import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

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
class AdminAccountTokenVersionTest {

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
        admin.setFullName("ExamSphere Admin");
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
    void successfulPasswordChangeIncrementsTokenVersion() {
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

        when(userRepository.saveAndFlush(admin))
                .thenReturn(admin);

        assertEquals(0L, admin.getTokenVersion());

        service.changePassword(
                authentication,
                new ChangeAdminPasswordRequest(
                        "CurrentPassword123!",
                        "NewPassword123!"
                )
        );

        assertEquals(1L, admin.getTokenVersion());
        assertEquals("new-bcrypt-hash", admin.getPassword());

        verify(userRepository).saveAndFlush(admin);
    }

    @Test
    void incorrectCurrentPasswordDoesNotRevokeTokens() {
        mockAdminLookup();

        when(passwordEncoder.matches(
                "IncorrectPassword123!",
                "existing-bcrypt-hash"
        )).thenReturn(false);

        assertThrows(
                ResponseStatusException.class,
                () -> service.changePassword(
                        authentication,
                        new ChangeAdminPasswordRequest(
                                "IncorrectPassword123!",
                                "NewPassword123!"
                        )
                )
        );

        assertEquals(0L, admin.getTokenVersion());

        verify(userRepository, never())
                .saveAndFlush(any(AppUser.class));
    }

    @Test
    void reusedPasswordDoesNotIncrementTokenVersion() {
        mockAdminLookup();

        when(passwordEncoder.matches(
                "CurrentPassword123!",
                "existing-bcrypt-hash"
        )).thenReturn(true);

        assertThrows(
                ResponseStatusException.class,
                () -> service.changePassword(
                        authentication,
                        new ChangeAdminPasswordRequest(
                                "CurrentPassword123!",
                                "CurrentPassword123!"
                        )
                )
        );

        assertEquals(0L, admin.getTokenVersion());

        verify(userRepository, never())
                .saveAndFlush(any(AppUser.class));
    }
}
