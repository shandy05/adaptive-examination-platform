
package com.examplatform.websocket;

import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;
import com.examplatform.security.JwtService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WebSocketAuthInterceptorTest {

        @Mock
        private JwtService jwtService;

        @Mock
        private UserRepository userRepository;

        @Mock
        private ExamWebSocketAuthorizationService authorizationService;

        private WebSocketAuthInterceptor interceptor;

        private MessageChannel channel;

        @BeforeEach
        void setUp() {

                interceptor = new WebSocketAuthInterceptor(
                                jwtService,
                                userRepository,
                                authorizationService);

                channel = mock(MessageChannel.class);
        }

        private AppUser createEnabledUser(
                        Long userId,
                        String email,
                        Role role) {

                AppUser user = mock(AppUser.class);

                when(user.getId()).thenReturn(userId);
                when(user.getEmail()).thenReturn(email);
                when(user.getRole()).thenReturn(role);
                when(user.isEnabled()).thenReturn(true);

                return user;
        }

        private Message<byte[]> createConnectMessage(String token) {

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);

                if (token != null) {
                        accessor.addNativeHeader(
                                        "Authorization",
                                        token.startsWith("Bearer ")
                                                        ? token
                                                        : "Bearer " + token);
                }

                accessor.setLeaveMutable(true);

                return MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());
        }

        private Message<byte[]> createSubscriptionMessage(
                        WebSocketUserPrincipal principal,
                        String destination) {

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);

                accessor.setUser(principal);
                accessor.setDestination(destination);
                accessor.setLeaveMutable(true);

                return MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());
        }

        private Message<byte[]> createSendMessage(
                        WebSocketUserPrincipal principal,
                        String destination) {

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setUser(principal);
                accessor.setDestination(destination);
                accessor.setLeaveMutable(true);

                return MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());
        }

        private void mockValidJwt(
                        String token,
                        String email,
                        Long userId,
                        Role role) {

                when(jwtService.extractUsername(token)).thenReturn(email);
                when(jwtService.isTokenValid(token, email)).thenReturn(true);
                when(jwtService.extractUserId(token)).thenReturn(userId);
                when(jwtService.extractRole(token)).thenReturn(role.name());

                AppUser user = createEnabledUser(userId, email, role);

                when(userRepository.findById(userId))
                                .thenReturn(Optional.of(user));
        }

        @Test
        void shouldAuthenticateConnectionWithValidJwt() {

                String token = "valid-test-token";
                String username = "student@example.com";

                mockValidJwt(token, username, 10L, Role.STUDENT);

                Message<byte[]> message = createConnectMessage(token);

                Message<?> result = interceptor.preSend(message, channel);

                assertEquals(message, result);

                StompHeaderAccessor accessor = StompHeaderAccessor.wrap(message);

                WebSocketUserPrincipal principal = assertInstanceOf(
                                WebSocketUserPrincipal.class,
                                accessor.getUser());

                assertEquals(10L, principal.getUserId());
                assertEquals(username, principal.getEmail());
                assertEquals("STUDENT", principal.getRole());

                verify(userRepository).findById(10L);
        }

        @Test
        void shouldRejectConnectionWhenAuthorizationHeaderIsMissing() {

                Message<byte[]> message = createConnectMessage(null);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(jwtService, userRepository);
        }

        @Test
        void shouldRejectConnectionWithInvalidAuthorizationFormat() {

                Message<byte[]> message = createConnectMessage("Invalid token");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(userRepository);
        }

        @Test
        void shouldRejectConnectionWhenJwtIsInvalidOrExpired() {

                String token = "expired-test-token";
                String username = "student@example.com";

                when(jwtService.extractUsername(token)).thenReturn(username);
                when(jwtService.isTokenValid(token, username)).thenReturn(false);

                Message<byte[]> message = createConnectMessage(token);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(userRepository);
        }

        @Test
        void shouldRejectConnectionWhenUserDoesNotExist() {

                String token = "valid-test-token";

                when(jwtService.extractUsername(token))
                                .thenReturn("student@example.com");
                when(jwtService.isTokenValid(token, "student@example.com"))
                                .thenReturn(true);
                when(jwtService.extractUserId(token)).thenReturn(10L);
                when(jwtService.extractRole(token)).thenReturn("STUDENT");

                when(userRepository.findById(10L))
                                .thenReturn(Optional.empty());

                Message<byte[]> message = createConnectMessage(token);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectConnectionWhenUserAccountIsDisabled() {

                String token = "valid-test-token";

                when(jwtService.extractUsername(token))
                                .thenReturn("student@example.com");
                when(jwtService.isTokenValid(token, "student@example.com"))
                                .thenReturn(true);
                when(jwtService.extractUserId(token)).thenReturn(10L);
                when(jwtService.extractRole(token)).thenReturn("STUDENT");

                AppUser user = mock(AppUser.class);

                when(user.isEnabled()).thenReturn(false);

                when(userRepository.findById(10L))
                                .thenReturn(Optional.of(user));

                Message<byte[]> message = createConnectMessage(token);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectConnectionWhenJwtEmailDoesNotMatchDatabaseUser() {

                String token = "valid-test-token";

                when(jwtService.extractUsername(token))
                                .thenReturn("different@example.com");
                when(jwtService.isTokenValid(token, "different@example.com"))
                                .thenReturn(true);
                when(jwtService.extractUserId(token)).thenReturn(10L);
                when(jwtService.extractRole(token)).thenReturn("STUDENT");

                AppUser user = mock(AppUser.class);

                // Only the enabled check is needed before email mismatch rejection.
                when(user.isEnabled()).thenReturn(true);
                when(user.getEmail()).thenReturn("student@example.com");

                when(userRepository.findById(10L))
                                .thenReturn(Optional.of(user));

                Message<byte[]> message = createConnectMessage(token);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectConnectionWhenJwtRoleDoesNotMatchDatabaseRole() {

                String token = "valid-test-token";

                when(jwtService.extractUsername(token))
                                .thenReturn("student@example.com");
                when(jwtService.isTokenValid(token, "student@example.com"))
                                .thenReturn(true);
                when(jwtService.extractUserId(token)).thenReturn(10L);
                when(jwtService.extractRole(token)).thenReturn("TEACHER");

                AppUser user = mock(AppUser.class);

                // Email must match before the interceptor checks the role.
                when(user.isEnabled()).thenReturn(true);
                when(user.getEmail()).thenReturn("student@example.com");
                when(user.getRole()).thenReturn(Role.STUDENT);

                when(userRepository.findById(10L))
                                .thenReturn(Optional.of(user));

                Message<byte[]> message = createConnectMessage(token);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldAllowAuthorizedExamSubscription() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                when(authorizationService.canAccessExam(
                                10L, "STUDENT", 5L)).thenReturn(true);

                Message<byte[]> message = createSubscriptionMessage(
                                principal,
                                "/topic/exams/5");

                Message<?> result = interceptor.preSend(message, channel);

                assertNotNull(result);

                verify(authorizationService).canAccessExam(
                                10L, "STUDENT", 5L);
        }

        @Test
        void shouldRejectUnauthorizedExamSubscription() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                when(authorizationService.canAccessExam(
                                10L, "STUDENT", 5L)).thenReturn(false);

                Message<byte[]> message = createSubscriptionMessage(
                                principal,
                                "/topic/exams/5");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectSubscriptionWithoutAuthenticatedPrincipal() {

                Message<byte[]> message = createSubscriptionMessage(
                                null,
                                "/topic/exams/5");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectUnsupportedSubscriptionDestination() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                Message<byte[]> message = createSubscriptionMessage(
                                principal,
                                "/topic/admin");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldAllowAuthenticatedStudentNotificationSubscription() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                Message<byte[]> message = createSubscriptionMessage(
                                principal,
                                "/user/queue/notifications");

                Message<?> result = interceptor.preSend(message, channel);

                assertNotNull(result);

                verifyNoInteractions(authorizationService);
        }

        @Test
        void shouldRejectStudentSubscriptionToExamSubmissions() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                Message<byte[]> message = createSubscriptionMessage(
                                principal,
                                "/topic/exams/5/submissions");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(authorizationService);
        }

        @Test
        void shouldRejectStudentSubscriptionToExamProgress() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                Message<byte[]> message = createSubscriptionMessage(
                                principal,
                                "/topic/exams/5/progress");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(authorizationService);
        }

        @Test
        void shouldAllowTeacherSubscriptionToExamSubmissionsWhenAuthorized() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                5L,
                                "teacher@example.com",
                                "TEACHER");

                when(authorizationService.canAccessExam(
                                5L, "TEACHER", 5L)).thenReturn(true);

                Message<byte[]> message = createSubscriptionMessage(
                                principal,
                                "/topic/exams/5/submissions");

                assertNotNull(interceptor.preSend(message, channel));

                verify(authorizationService).canAccessExam(
                                5L, "TEACHER", 5L);
        }

        @Test
        void shouldAllowAdminSubscriptionToExamProgressWhenAuthorized() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                1L,
                                "admin@example.com",
                                "ADMIN");

                when(authorizationService.canAccessExam(
                                1L, "ADMIN", 5L)).thenReturn(true);

                Message<byte[]> message = createSubscriptionMessage(
                                principal,
                                "/topic/exams/5/progress");

                assertNotNull(interceptor.preSend(message, channel));

                verify(authorizationService).canAccessExam(
                                1L, "ADMIN", 5L);
        }

        @Test
        void shouldAllowAuthorizedUserToSendExamSubmission() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                when(authorizationService.canAccessExam(
                                10L, "STUDENT", 5L)).thenReturn(true);

                Message<byte[]> message = createSendMessage(
                                principal,
                                "/app/exams/5/submit");

                assertNotNull(interceptor.preSend(message, channel));

                verify(authorizationService).canAccessExam(
                                10L, "STUDENT", 5L);
        }

        @Test
        void shouldAllowAuthorizedUserToSendExamProgress() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                when(authorizationService.canAccessExam(
                                10L, "STUDENT", 5L)).thenReturn(true);

                Message<byte[]> message = createSendMessage(
                                principal,
                                "/app/exams/5/progress");

                assertNotNull(interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectSendWithoutAuthenticatedPrincipal() {

                Message<byte[]> message = createSendMessage(
                                null,
                                "/app/exams/5/submit");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectDirectSendToBrokerDestination() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                Message<byte[]> message = createSendMessage(
                                principal,
                                "/topic/exams/5");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectSendToUnauthorizedExam() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                when(authorizationService.canAccessExam(
                                10L, "STUDENT", 5L)).thenReturn(false);

                Message<byte[]> message = createSendMessage(
                                principal,
                                "/app/exams/5/submit");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectUnsupportedApplicationDestination() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                Message<byte[]> message = createSendMessage(
                                principal,
                                "/app/admin/delete");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectMalformedExamIdInSendDestination() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                Message<byte[]> message = createSendMessage(
                                principal,
                                "/app/exams/abc/submit");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectTeacherSendingStudentExamSubmission() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                5L,
                                "teacher@example.com",
                                "TEACHER");

                Message<byte[]> message = createSendMessage(
                                principal,
                                "/app/exams/5/submit");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(authorizationService);
        }

        @Test
        void shouldRejectAdminSendingStudentExamSubmission() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                1L,
                                "admin@example.com",
                                "ADMIN");

                Message<byte[]> message = createSendMessage(
                                principal,
                                "/app/exams/5/submit");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(authorizationService);
        }

        @Test
        void shouldRejectTeacherSendingStudentExamProgress() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                5L,
                                "teacher@example.com",
                                "TEACHER");

                Message<byte[]> message = createSendMessage(
                                principal,
                                "/app/exams/5/progress");

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(authorizationService);
        }
}
