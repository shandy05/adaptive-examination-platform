
package com.examplatform.websocket;

import com.examplatform.security.JwtService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;

import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WebSocketSessionValidationInterceptorTest {

        private static final String SESSION_ID = "session-123";
        private static final String JWT = "test-jwt-token";

        @Mock
        private WebSocketSessionSecurityService sessionSecurityService;

        @Mock
        private JwtService jwtService;

        @Mock
        private MessageChannel channel;

        private WebSocketSessionValidationInterceptor interceptor;
        private WebSocketUserPrincipal principal;

        @BeforeEach
        void setUp() {

                interceptor = new WebSocketSessionValidationInterceptor(
                                sessionSecurityService,
                                jwtService);

                principal = new WebSocketUserPrincipal(
                                10L,
                                "teacher@example.com",
                                "TEACHER");
        }

        private Message<byte[]> createMessage(
                        StompCommand command,
                        Principal user,
                        String authorizationHeader) {
                StompHeaderAccessor accessor = StompHeaderAccessor.create(command);

                accessor.setSessionId(SESSION_ID);

                if (user != null) {
                        accessor.setUser(user);
                }

                if (authorizationHeader != null) {
                        accessor.setNativeHeader(
                                        "Authorization",
                                        authorizationHeader);
                }

                accessor.setLeaveMutable(true);

                return MessageBuilder.createMessage(
                                "Test message".getBytes(StandardCharsets.UTF_8),
                                accessor.getMessageHeaders());
        }

        @Test
        void validConnectionRegistersSessionWithExpiration() {

                Message<?> message = createMessage(
                                StompCommand.CONNECT,
                                principal,
                                "Bearer " + JWT);

                Instant expiration = Instant.now().plusSeconds(3600);

                when(jwtService.extractTokenVersion(JWT))
                                .thenReturn(2L);

                when(jwtService.extractExpiration(JWT))
                                .thenReturn(expiration);

                when(sessionSecurityService.isPrincipalValid(
                                SESSION_ID,
                                principal)).thenReturn(true);

                assertSame(
                                message,
                                interceptor.preSend(message, channel));

                verify(sessionSecurityService).register(
                                SESSION_ID,
                                principal,
                                2L,
                                expiration);
        }

        @Test
        void revokedConnectionIsRejectedAndRemoved() {

                Message<?> message = createMessage(
                                StompCommand.CONNECT,
                                principal,
                                "Bearer " + JWT);

                Instant expiration = Instant.now().plusSeconds(3600);

                when(jwtService.extractExpiration(JWT))
                                .thenReturn(expiration);

                when(sessionSecurityService.isPrincipalValid(
                                SESSION_ID,
                                principal)).thenReturn(false);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verify(sessionSecurityService).register(
                                SESSION_ID,
                                principal,
                                0L,
                                expiration);

                verify(sessionSecurityService).remove(SESSION_ID);
        }

        @Test
        void expiredJwtIsRejectedDuringConnect() {

                Message<?> message = createMessage(
                                StompCommand.CONNECT,
                                principal,
                                "Bearer " + JWT);

                when(jwtService.extractExpiration(JWT))
                                .thenReturn(
                                                Instant.now().minusSeconds(60));

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(sessionSecurityService);
        }

        @Test
        void missingJwtExpirationIsRejected() {

                Message<?> message = createMessage(
                                StompCommand.CONNECT,
                                principal,
                                "Bearer " + JWT);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(sessionSecurityService);
        }

        @Test
        void connectionWithoutPrincipalIsRejected() {

                Message<?> message = createMessage(
                                StompCommand.CONNECT,
                                null,
                                "Bearer " + JWT);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(
                                sessionSecurityService,
                                jwtService);
        }

        @Test
        void connectionWithoutAuthorizationHeaderIsRejected() {

                Message<?> message = createMessage(
                                StompCommand.CONNECT,
                                principal,
                                null);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));

                verifyNoInteractions(
                                sessionSecurityService,
                                jwtService);
        }

        @Test
        void validSubscriptionIsAllowed() {

                Message<?> message = createMessage(
                                StompCommand.SUBSCRIBE,
                                principal,
                                null);

                when(sessionSecurityService.isPrincipalValid(
                                SESSION_ID,
                                principal)).thenReturn(true);

                assertSame(
                                message,
                                interceptor.preSend(message, channel));
        }

        @Test
        void revokedSubscriptionIsRejected() {

                Message<?> message = createMessage(
                                StompCommand.SUBSCRIBE,
                                principal,
                                null);

                when(sessionSecurityService.isPrincipalValid(
                                SESSION_ID,
                                principal)).thenReturn(false);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void validSendIsAllowed() {

                Message<?> message = createMessage(
                                StompCommand.SEND,
                                principal,
                                null);

                when(sessionSecurityService.isPrincipalValid(
                                SESSION_ID,
                                principal)).thenReturn(true);

                assertSame(
                                message,
                                interceptor.preSend(message, channel));
        }

        @Test
        void revokedSendIsRejected() {

                Message<?> message = createMessage(
                                StompCommand.SEND,
                                principal,
                                null);

                when(sessionSecurityService.isPrincipalValid(
                                SESSION_ID,
                                principal)).thenReturn(false);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> interceptor.preSend(message, channel));
        }

        @Test
        void disconnectRemovesSession() {

                Message<?> message = createMessage(
                                StompCommand.DISCONNECT,
                                null,
                                null);

                assertSame(
                                message,
                                interceptor.preSend(message, channel));

                verify(sessionSecurityService).remove(SESSION_ID);
        }
}
