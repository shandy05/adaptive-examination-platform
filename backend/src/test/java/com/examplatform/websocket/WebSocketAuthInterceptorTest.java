
package com.examplatform.websocket;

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
        private ExamWebSocketAuthorizationService authorizationService;

        private WebSocketAuthInterceptor interceptor;

        private MessageChannel channel;

        @BeforeEach
        void setUp() {
                interceptor = new WebSocketAuthInterceptor(
                                jwtService,
                                authorizationService);

                channel = mock(MessageChannel.class);
        }

        @Test
        void shouldAuthenticateConnectionWithValidJwt() {

                String token = "valid-test-token";
                String username = "student@example.com";

                when(jwtService.extractUsername(token)).thenReturn(username);
                when(jwtService.isTokenValid(token, username)).thenReturn(true);
                when(jwtService.extractUserId(token)).thenReturn(10L);
                when(jwtService.extractRole(token)).thenReturn("STUDENT");

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);

                accessor.addNativeHeader("Authorization", "Bearer " + token);
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

                Message<?> result = interceptor.preSend(message, channel);

                assertEquals(message, result);

                WebSocketUserPrincipal principal = assertInstanceOf(
                                WebSocketUserPrincipal.class,
                                accessor.getUser());

                assertEquals(10L, principal.getUserId());
                assertEquals(username, principal.getEmail());
                assertEquals("STUDENT", principal.getRole());
        }

        @Test
        void shouldRejectConnectionWhenAuthorizationHeaderIsMissing() {

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);

                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectConnectionWithInvalidAuthorizationFormat() {

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);

                accessor.addNativeHeader("Authorization", "Invalid token");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectConnectionWhenJwtIsInvalidOrExpired() {

                String token = "expired-test-token";
                String username = "student@example.com";

                when(jwtService.extractUsername(token)).thenReturn(username);
                when(jwtService.isTokenValid(token, username)).thenReturn(false);

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);

                accessor.addNativeHeader("Authorization", "Bearer " + token);
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);

                accessor.setUser(principal);
                accessor.setDestination("/topic/exams/5");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);

                accessor.setUser(principal);
                accessor.setDestination("/topic/exams/5");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void shouldRejectSubscriptionWithoutAuthenticatedPrincipal() {

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);

                accessor.setDestination("/topic/exams/5");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);

                accessor.setUser(principal);
                accessor.setDestination("/topic/admin");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);

                accessor.setUser(principal);
                accessor.setDestination("/user/queue/notifications");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

                Message<?> result = interceptor.preSend(message, channel);

                assertNotNull(result);
        }

        @Test
        void shouldAllowAuthorizedUserToSendExamSubmission() {

                WebSocketUserPrincipal principal = new WebSocketUserPrincipal(
                                10L,
                                "student@example.com",
                                "STUDENT");

                when(authorizationService.canAccessExam(
                                10L, "STUDENT", 5L)).thenReturn(true);

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setUser(principal);
                accessor.setDestination("/app/exams/5/submit");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

                Message<?> result = interceptor.preSend(message, channel);

                assertNotNull(result);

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setUser(principal);
                accessor.setDestination("/app/exams/5/progress");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

                Message<?> result = interceptor.preSend(message, channel);

                assertNotNull(result);
        }

        @Test
        void shouldRejectSendWithoutAuthenticatedPrincipal() {

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setDestination("/app/exams/5/submit");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setUser(principal);
                accessor.setDestination("/topic/exams/5");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setUser(principal);
                accessor.setDestination("/app/exams/5/submit");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setUser(principal);
                accessor.setDestination("/app/admin/delete");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setUser(principal);
                accessor.setDestination("/app/exams/abc/submit");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setUser(principal);
                accessor.setDestination("/app/exams/5/submit");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setUser(principal);
                accessor.setDestination("/app/exams/5/submit");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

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

                StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);

                accessor.setUser(principal);
                accessor.setDestination("/app/exams/5/progress");
                accessor.setLeaveMutable(true);

                Message<byte[]> message = MessageBuilder.createMessage(
                                new byte[0],
                                accessor.getMessageHeaders());

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(authorizationService);
        }
}
