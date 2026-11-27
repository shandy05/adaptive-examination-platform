
package com.examplatform.service;

import com.examplatform.dto.UserManagementResponse;
import com.examplatform.dto.admin.UpdateUserRoleRequest;
import com.examplatform.dto.admin.UpdateUserStatusRequest;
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
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminUserManagementServiceTest {

    @Mock
    private UserRepository userRepository;

    private AdminUserManagementService service;

    private AppUser admin;
    private AppUser student;
    private Authentication authentication;

    @BeforeEach
    void setUp() {
        service = new AdminUserManagementService(
                userRepository
        );

        admin = createUser(
                1L,
                "Admin",
                "admin@example.com",
                Role.ADMIN,
                true
        );

        student = createUser(
                2L,
                "Test Student",
                "student@example.com",
                Role.STUDENT,
                true
        );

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

    private AppUser createUser(
            Long id,
            String fullName,
            String email,
            Role role,
            boolean enabled
    ) {
        AppUser user = new AppUser();

        ReflectionTestUtils.setField(
                user,
                "id",
                id
        );

        user.setFullName(fullName);
        user.setEmail(email);
        user.setPassword("bcrypt-hash");
        user.setRole(role);
        user.setEnabled(enabled);

        return user;
    }

    private void mockAdminAuthentication() {
        when(
                userRepository.findByEmailIgnoreCase(
                        "admin@example.com"
                )
        ).thenReturn(Optional.of(admin));
    }

    private void mockActiveAdmins(AppUser... admins) {
        when(
                userRepository
                        .findByRoleAndEnabledTrueOrderByIdAsc(
                                Role.ADMIN
                        )
        ).thenReturn(List.of(admins));
    }

    private void mockTarget(AppUser user) {
        when(
                userRepository.findById(user.getId())
        ).thenReturn(Optional.of(user));
    }

    @Test
    void shouldChangeStudentRoleToTeacher() {
        mockActiveAdmins(admin);
        mockAdminAuthentication();
        mockTarget(student);

        when(
                userRepository.saveAndFlush(student)
        ).thenReturn(student);

        UserManagementResponse response =
                service.updateRole(
                        2L,
                        new UpdateUserRoleRequest(
                                Role.TEACHER
                        ),
                        authentication
                );

        assertNotNull(response);
        assertEquals(
                Role.TEACHER,
                student.getRole()
        );

        verify(userRepository).saveAndFlush(student);
    }

    @Test
    void shouldDisableStudentAccount() {
        mockActiveAdmins(admin);
        mockAdminAuthentication();
        mockTarget(student);

        when(
                userRepository.saveAndFlush(student)
        ).thenReturn(student);

        UserManagementResponse response =
                service.updateStatus(
                        2L,
                        new UpdateUserStatusRequest(false),
                        authentication
                );

        assertNotNull(response);
        assertFalse(student.isEnabled());

        verify(userRepository).saveAndFlush(student);
    }

    @Test
    void shouldEnableDisabledStudentAccount() {
        student.setEnabled(false);

        mockActiveAdmins(admin);
        mockAdminAuthentication();
        mockTarget(student);

        when(
                userRepository.saveAndFlush(student)
        ).thenReturn(student);

        service.updateStatus(
                2L,
                new UpdateUserStatusRequest(true),
                authentication
        );

        assertTrue(student.isEnabled());

        verify(userRepository).saveAndFlush(student);
    }

    @Test
    void shouldRejectChangingOwnRole() {
        mockActiveAdmins(admin);
        mockAdminAuthentication();
        mockTarget(admin);

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.updateRole(
                                1L,
                                new UpdateUserRoleRequest(
                                        Role.STUDENT
                                ),
                                authentication
                        )
                );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );

        verify(userRepository, never())
                .saveAndFlush(any(AppUser.class));
    }

    @Test
    void shouldRejectDisablingOwnAccount() {
        mockActiveAdmins(admin);
        mockAdminAuthentication();
        mockTarget(admin);

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.updateStatus(
                                1L,
                                new UpdateUserStatusRequest(false),
                                authentication
                        )
                );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );

        verify(userRepository, never())
                .saveAndFlush(any(AppUser.class));
    }

    @Test
    void shouldRejectUnauthenticatedRequest() {
        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.updateRole(
                                2L,
                                new UpdateUserRoleRequest(
                                        Role.TEACHER
                                ),
                                null
                        )
                );

        assertEquals(
                HttpStatus.UNAUTHORIZED,
                exception.getStatusCode()
        );

        verify(userRepository, never())
                .saveAndFlush(any(AppUser.class));
    }

    @Test
    void shouldRejectDisabledAdministrator() {
        admin.setEnabled(false);

        mockActiveAdmins();
        mockAdminAuthentication();

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.updateStatus(
                                2L,
                                new UpdateUserStatusRequest(false),
                                authentication
                        )
                );

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode()
        );

        verify(userRepository, never())
                .saveAndFlush(any(AppUser.class));
    }

    @Test
    void shouldRejectMissingUser() {
        mockActiveAdmins(admin);
        mockAdminAuthentication();

        when(
                userRepository.findById(999L)
        ).thenReturn(Optional.empty());

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.updateRole(
                                999L,
                                new UpdateUserRoleRequest(
                                        Role.TEACHER
                                ),
                                authentication
                        )
                );

        assertEquals(
                HttpStatus.NOT_FOUND,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectNullRole() {
        mockActiveAdmins(admin);
        mockAdminAuthentication();
        mockTarget(student);

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.updateRole(
                                2L,
                                new UpdateUserRoleRequest(null),
                                authentication
                        )
                );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldRejectNullStatus() {
        mockActiveAdmins(admin);
        mockAdminAuthentication();
        mockTarget(student);

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> service.updateStatus(
                                2L,
                                new UpdateUserStatusRequest(null),
                                authentication
                        )
                );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );
    }

    @Test
    void shouldAllowChangingAnotherAdminWhenTwoExist() {
        AppUser secondAdmin = createUser(
                3L,
                "Second Admin",
                "admin2@example.com",
                Role.ADMIN,
                true
        );

        mockActiveAdmins(admin, secondAdmin);
        mockAdminAuthentication();
        mockTarget(secondAdmin);

        when(
                userRepository.saveAndFlush(secondAdmin)
        ).thenReturn(secondAdmin);

        service.updateRole(
                3L,
                new UpdateUserRoleRequest(
                        Role.TEACHER
                ),
                authentication
        );

        assertEquals(
                Role.TEACHER,
                secondAdmin.getRole()
        );

        assertEquals(
                Role.ADMIN,
                admin.getRole()
        );

        verify(userRepository)
                .saveAndFlush(secondAdmin);
    }
}
