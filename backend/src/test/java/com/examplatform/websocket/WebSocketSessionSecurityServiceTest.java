
package com.examplatform.websocket;

import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WebSocketSessionSecurityServiceTest {

        private static final String SESSION_ID = "session-123";

        private static final Instant START_TIME = Instant.parse("2026-11-27T12:00:00Z");

        @Mock
        private UserRepository userRepository;

        private WebSocketSessionSecurityService service;
        private AppUser user;
        private WebSocketUserPrincipal principal;

        private AtomicReference<Instant> currentTime;

        @BeforeEach
        void setUp() {

                currentTime = new AtomicReference<>(START_TIME);

                service = new WebSocketSessionSecurityService(
                                userRepository,
                                currentTime::get);

                user = new AppUser();

                ReflectionTestUtils.setField(
                                user,
                                "id",
                                10L);

                user.setFullName("Test Teacher");
                user.setEmail("teacher@example.com");
                user.setRole(Role.TEACHER);
                user.setEnabled(true);

                principal = new WebSocketUserPrincipal(
                                10L,
                                "teacher@example.com",
                                "TEACHER");
        }

        private void registerSession() {
                service.register(
                                SESSION_ID,
                                principal,
                                user.getTokenVersion(),
                                START_TIME.plusSeconds(3600));
        }

        private void mockUserLookup() {
                when(userRepository.findById(10L))
                                .thenReturn(Optional.of(user));
        }

        @Test
        void validSessionIsAccepted() {

                registerSession();
                mockUserLookup();

                assertTrue(service.isSessionValid(SESSION_ID));

                assertTrue(service.isPrincipalValid(
                                SESSION_ID,
                                principal));
        }

        @Test
        void passwordChangeRevokesExistingSession() {

                registerSession();
                user.incrementTokenVersion();

                mockUserLookup();

                assertFalse(service.isSessionValid(SESSION_ID));
        }

        @Test
        void disabledAccountRevokesExistingSession() {

                registerSession();
                user.setEnabled(false);

                mockUserLookup();

                assertFalse(service.isSessionValid(SESSION_ID));
        }

        @Test
        void roleChangeRevokesExistingSession() {

                registerSession();
                user.setRole(Role.STUDENT);

                mockUserLookup();

                assertFalse(service.isSessionValid(SESSION_ID));
        }

        @Test
        void emailChangeRevokesExistingSession() {

                registerSession();
                user.setEmail("newteacher@example.com");

                mockUserLookup();

                assertFalse(service.isSessionValid(SESSION_ID));
        }

        @Test
        void deletedAccountRevokesExistingSession() {

                registerSession();

                when(userRepository.findById(10L))
                                .thenReturn(Optional.empty());

                assertFalse(service.isSessionValid(SESSION_ID));
        }

        @Test
        void mismatchedPrincipalIsRejected() {

                registerSession();

                WebSocketUserPrincipal differentPrincipal = new WebSocketUserPrincipal(
                                999L,
                                "teacher@example.com",
                                "TEACHER");

                assertFalse(service.isPrincipalValid(
                                SESSION_ID,
                                differentPrincipal));
        }

        @Test
        void removedSessionIsRejected() {

                registerSession();
                service.remove(SESSION_ID);

                assertFalse(service.isSessionValid(SESSION_ID));

                verifyNoInteractions(userRepository);
        }

        @Test
        void unknownSessionIsRejected() {

                assertFalse(service.isSessionValid("unknown-session"));
                assertFalse(service.isSessionValid(null));

                verifyNoInteractions(userRepository);
        }

        @Test
        void sessionExpiresAfterConnectionWasEstablished() {

                registerSession();
                mockUserLookup();

                assertTrue(service.isSessionValid(SESSION_ID));

                currentTime.set(START_TIME.plusSeconds(3601));

                assertFalse(service.isSessionValid(SESSION_ID));

                verify(userRepository, times(1))
                                .findById(10L);
        }

        @Test
        void sessionIsRejectedAtExactExpirationTime() {

                registerSession();

                currentTime.set(START_TIME.plusSeconds(3600));

                assertFalse(service.isSessionValid(SESSION_ID));

                verifyNoInteractions(userRepository);
        }

        @Test
        void registrationWithExpiredJwtIsRejected() {

                assertThrows(
                                IllegalArgumentException.class,
                                () -> service.register(
                                                SESSION_ID,
                                                principal,
                                                0L,
                                                START_TIME.minusSeconds(1)));

                assertFalse(service.isSessionValid(SESSION_ID));

                verifyNoInteractions(userRepository);
        }

        @Test
        void registrationWithoutExpirationIsRejected() {

                assertThrows(
                                IllegalArgumentException.class,
                                () -> service.register(
                                                SESSION_ID,
                                                principal,
                                                0L,
                                                null));

                verifyNoInteractions(userRepository);
        }
}
