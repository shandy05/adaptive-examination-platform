
package com.examplatform.service;

import com.examplatform.dto.UserManagementResponse;
import com.examplatform.dto.admin.UpdateUserRoleRequest;
import com.examplatform.dto.admin.UpdateUserStatusRequest;
import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;
import com.examplatform.security.JwtAuthenticationFilter;
import com.examplatform.security.JwtService;

import jakarta.servlet.FilterChain;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminUserManagementServiceTest {

        private static final String TEST_JWT_SECRET = "ExamSphere-Admin-User-Management-Revocation-Test-Key-2026-1234567890";

        @Mock
        private UserRepository userRepository;

        private AdminUserManagementService service;

        private AppUser admin;
        private AppUser student;
        private Authentication authentication;

        @BeforeEach
        void setUp() {

                SecurityContextHolder.clearContext();

                service = new AdminUserManagementService(
                                userRepository);

                admin = createUser(
                                1L,
                                "Admin",
                                "admin@example.com",
                                Role.ADMIN,
                                true);

                student = createUser(
                                2L,
                                "Test Student",
                                "student@example.com",
                                Role.STUDENT,
                                true);

                authentication = new UsernamePasswordAuthenticationToken(
                                "admin@example.com",
                                null,
                                List.of(
                                                new SimpleGrantedAuthority(
                                                                "ROLE_ADMIN")));
        }

        @AfterEach
        void tearDown() {
                SecurityContextHolder.clearContext();
        }

        private AppUser createUser(
                        Long id,
                        String fullName,
                        String email,
                        Role role,
                        boolean enabled) {

                AppUser user = new AppUser();

                ReflectionTestUtils.setField(
                                user,
                                "id",
                                id);

                user.setFullName(fullName);
                user.setEmail(email);
                user.setPassword("bcrypt-hash");
                user.setRole(role);
                user.setEnabled(enabled);

                return user;
        }

        private void mockAdminAuthentication() {

                when(userRepository.findByEmailIgnoreCase(
                                "admin@example.com"))
                                .thenReturn(Optional.of(admin));
        }

        private void mockActiveAdmins(
                        AppUser... admins) {

                when(userRepository
                                .findByRoleAndEnabledTrueOrderByIdAsc(
                                                Role.ADMIN))
                                .thenReturn(List.of(admins));
        }

        private void mockTarget(AppUser user) {

                when(userRepository.findById(user.getId()))
                                .thenReturn(Optional.of(user));
        }

        private void mockStudentSave() {

                when(userRepository.saveAndFlush(student))
                                .thenReturn(student);
        }

        /*
         * Pass a JWT through the real authentication
         * filter using the current mocked database user.
         *
         * This verifies actual token-version enforcement,
         * not merely that a counter was incremented.
         */
        private Authentication authenticateStudentToken(
                        String token) throws Exception {

                when(userRepository.findByEmailIgnoreCase(
                                "student@example.com"))
                                .thenReturn(Optional.of(student));

                JwtService jwtService = new JwtService(TEST_JWT_SECRET);

                JwtAuthenticationFilter filter = new JwtAuthenticationFilter(
                                jwtService,
                                userRepository);

                MockHttpServletRequest request = new MockHttpServletRequest(
                                "GET",
                                "/api/users/me");

                request.addHeader(
                                "Authorization",
                                "Bearer " + token);

                MockHttpServletResponse response = new MockHttpServletResponse();

                FilterChain filterChain = mock(FilterChain.class);

                SecurityContextHolder.clearContext();

                filter.doFilter(
                                request,
                                response,
                                filterChain);

                verify(filterChain).doFilter(
                                request,
                                response);

                return SecurityContextHolder
                                .getContext()
                                .getAuthentication();
        }

        // Existing test 1

        @Test
        void shouldChangeStudentRoleToTeacher() {

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(student);
                mockStudentSave();

                UserManagementResponse response = service.updateRole(
                                2L,
                                new UpdateUserRoleRequest(
                                                Role.TEACHER),
                                authentication);

                assertNotNull(response);
                assertEquals(
                                Role.TEACHER,
                                student.getRole());

                assertEquals(
                                1L,
                                student.getTokenVersion());

                verify(userRepository)
                                .saveAndFlush(student);
        }

        // Existing test 2

        @Test
        void shouldDisableStudentAccount() {

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(student);
                mockStudentSave();

                UserManagementResponse response = service.updateStatus(
                                2L,
                                new UpdateUserStatusRequest(false),
                                authentication);

                assertNotNull(response);
                assertFalse(student.isEnabled());

                assertEquals(
                                1L,
                                student.getTokenVersion());

                verify(userRepository)
                                .saveAndFlush(student);
        }

        // Existing test 3

        @Test
        void shouldEnableDisabledStudentAccount() {

                student.setEnabled(false);

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(student);
                mockStudentSave();

                service.updateStatus(
                                2L,
                                new UpdateUserStatusRequest(true),
                                authentication);

                assertTrue(student.isEnabled());

                assertEquals(
                                1L,
                                student.getTokenVersion());

                verify(userRepository)
                                .saveAndFlush(student);
        }

        // Existing test 4

        @Test
        void shouldRejectChangingOwnRole() {

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(admin);

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> service.updateRole(
                                                1L,
                                                new UpdateUserRoleRequest(
                                                                Role.STUDENT),
                                                authentication));

                assertEquals(
                                HttpStatus.FORBIDDEN,
                                exception.getStatusCode());

                assertEquals(
                                0L,
                                admin.getTokenVersion());

                verify(userRepository, never())
                                .saveAndFlush(any(AppUser.class));
        }

        // Existing test 5

        @Test
        void shouldRejectDisablingOwnAccount() {

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(admin);

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> service.updateStatus(
                                                1L,
                                                new UpdateUserStatusRequest(false),
                                                authentication));

                assertEquals(
                                HttpStatus.FORBIDDEN,
                                exception.getStatusCode());

                assertEquals(
                                0L,
                                admin.getTokenVersion());

                verify(userRepository, never())
                                .saveAndFlush(any(AppUser.class));
        }

        // Existing test 6

        @Test
        void shouldRejectUnauthenticatedRequest() {

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> service.updateRole(
                                                2L,
                                                new UpdateUserRoleRequest(
                                                                Role.TEACHER),
                                                null));

                assertEquals(
                                HttpStatus.UNAUTHORIZED,
                                exception.getStatusCode());

                verify(userRepository, never())
                                .saveAndFlush(any(AppUser.class));
        }

        // Existing test 7

        @Test
        void shouldRejectDisabledAdministrator() {

                admin.setEnabled(false);

                mockActiveAdmins();
                mockAdminAuthentication();

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> service.updateStatus(
                                                2L,
                                                new UpdateUserStatusRequest(false),
                                                authentication));

                assertEquals(
                                HttpStatus.FORBIDDEN,
                                exception.getStatusCode());

                verify(userRepository, never())
                                .saveAndFlush(any(AppUser.class));
        }

        // Existing test 8

        @Test
        void shouldRejectMissingUser() {

                mockActiveAdmins(admin);
                mockAdminAuthentication();

                when(userRepository.findById(999L))
                                .thenReturn(Optional.empty());

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> service.updateRole(
                                                999L,
                                                new UpdateUserRoleRequest(
                                                                Role.TEACHER),
                                                authentication));

                assertEquals(
                                HttpStatus.NOT_FOUND,
                                exception.getStatusCode());
        }

        // Existing test 9

        @Test
        void shouldRejectNullRole() {

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(student);

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> service.updateRole(
                                                2L,
                                                new UpdateUserRoleRequest(null),
                                                authentication));

                assertEquals(
                                HttpStatus.BAD_REQUEST,
                                exception.getStatusCode());

                assertEquals(
                                0L,
                                student.getTokenVersion());
        }

        // Existing test 10

        @Test
        void shouldRejectNullStatus() {

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(student);

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> service.updateStatus(
                                                2L,
                                                new UpdateUserStatusRequest(null),
                                                authentication));

                assertEquals(
                                HttpStatus.BAD_REQUEST,
                                exception.getStatusCode());

                assertEquals(
                                0L,
                                student.getTokenVersion());
        }

        // Existing test 11

        @Test
        void shouldAllowChangingAnotherAdminWhenTwoExist() {

                AppUser secondAdmin = createUser(
                                3L,
                                "Second Admin",
                                "admin2@example.com",
                                Role.ADMIN,
                                true);

                mockActiveAdmins(admin, secondAdmin);
                mockAdminAuthentication();
                mockTarget(secondAdmin);

                when(userRepository.saveAndFlush(secondAdmin))
                                .thenReturn(secondAdmin);

                service.updateRole(
                                3L,
                                new UpdateUserRoleRequest(
                                                Role.TEACHER),
                                authentication);

                assertEquals(
                                Role.TEACHER,
                                secondAdmin.getRole());

                assertEquals(
                                Role.ADMIN,
                                admin.getRole());

                assertEquals(
                                1L,
                                secondAdmin.getTokenVersion());

                verify(userRepository)
                                .saveAndFlush(secondAdmin);
        }

        /*
         * NEW TEST 12:
         *
         * Setting an account to its existing role
         * must not invalidate its JWT.
         */
        @Test
        void unchangedRoleDoesNotIncrementTokenVersion() {

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(student);

                UserManagementResponse response = service.updateRole(
                                2L,
                                new UpdateUserRoleRequest(
                                                Role.STUDENT),
                                authentication);

                assertNotNull(response);

                assertEquals(
                                Role.STUDENT,
                                student.getRole());

                assertEquals(
                                0L,
                                student.getTokenVersion());

                verify(userRepository, never())
                                .saveAndFlush(any(AppUser.class));
        }

        /*
         * NEW TEST 13:
         *
         * Setting an account to its existing status
         * must not invalidate its JWT.
         */
        @Test
        void unchangedStatusDoesNotIncrementTokenVersion() {

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(student);

                UserManagementResponse response = service.updateStatus(
                                2L,
                                new UpdateUserStatusRequest(true),
                                authentication);

                assertNotNull(response);
                assertTrue(student.isEnabled());

                assertEquals(
                                0L,
                                student.getTokenVersion());

                verify(userRepository, never())
                                .saveAndFlush(any(AppUser.class));
        }

        /*
         * NEW TEST 14:
         *
         * A JWT issued before account disabling must
         * remain invalid after the account is re-enabled.
         */
        @Test
        void oldJwtRemainsRevokedAfterDisableAndReenable()
                        throws Exception {

                JwtService jwtService = new JwtService(TEST_JWT_SECRET);

                String oldToken = jwtService.generateToken(student);

                assertEquals(
                                0L,
                                jwtService.extractTokenVersion(oldToken));

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(student);
                mockStudentSave();

                service.updateStatus(
                                2L,
                                new UpdateUserStatusRequest(false),
                                authentication);

                assertFalse(student.isEnabled());

                assertEquals(
                                1L,
                                student.getTokenVersion());

                service.updateStatus(
                                2L,
                                new UpdateUserStatusRequest(true),
                                authentication);

                assertTrue(student.isEnabled());

                assertEquals(
                                2L,
                                student.getTokenVersion());

                /*
                 * The token is correctly signed and
                 * has not expired, but is revoked.
                 */
                assertTrue(
                                jwtService.isTokenValid(
                                                oldToken,
                                                student.getEmail()));

                Authentication oldAuthentication = authenticateStudentToken(oldToken);

                assertNull(
                                oldAuthentication,
                                "An old JWT must remain invalid after re-enabling the account");
        }

        /*
         * NEW TEST 15:
         *
         * A role change must revoke an existing token.
         * A newly issued token should authenticate
         * with the current database role.
         */
        @Test
        void changingRoleRevokesOldJwtAndAllowsNewJwt()
                        throws Exception {

                JwtService jwtService = new JwtService(TEST_JWT_SECRET);

                String oldToken = jwtService.generateToken(student);

                assertEquals(
                                "STUDENT",
                                jwtService.extractRole(oldToken));

                mockActiveAdmins(admin);
                mockAdminAuthentication();
                mockTarget(student);
                mockStudentSave();

                service.updateRole(
                                2L,
                                new UpdateUserRoleRequest(
                                                Role.TEACHER),
                                authentication);

                assertEquals(
                                Role.TEACHER,
                                student.getRole());

                assertEquals(
                                1L,
                                student.getTokenVersion());

                Authentication oldAuthentication = authenticateStudentToken(oldToken);

                assertNull(
                                oldAuthentication,
                                "The previous JWT should be revoked");

                String newToken = jwtService.generateToken(student);

                Authentication newAuthentication = authenticateStudentToken(newToken);

                assertNotNull(newAuthentication);

                assertTrue(
                                newAuthentication.getAuthorities()
                                                .stream()
                                                .anyMatch(authority -> authority.getAuthority()
                                                                .equals("ROLE_TEACHER")));
        }
}
