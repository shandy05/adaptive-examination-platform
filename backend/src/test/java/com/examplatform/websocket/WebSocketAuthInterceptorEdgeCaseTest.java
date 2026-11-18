
package com.examplatform.websocket;

import com.examplatform.security.JwtService;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WebSocketAuthInterceptorEdgeCaseTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private ExamWebSocketAuthorizationService authorizationService;

    @Mock
    private MessageChannel channel;

    @InjectMocks
    private WebSocketAuthInterceptor interceptor;

    private Message<byte[]> createMessage(
            StompHeaderAccessor accessor) {

        return MessageBuilder.createMessage(
                new byte[0],
                accessor.getMessageHeaders());
    }

    private StompHeaderAccessor authenticatedAccessor(
            StompCommand command,
            String destination) {

        StompHeaderAccessor accessor = StompHeaderAccessor.create(command);

        accessor.setUser(
                new WebSocketUserPrincipal(
                        10L,
                        "student@example.com",
                        "STUDENT"));

        if (destination != null) {
            accessor.setDestination(destination);
        }

        return accessor;
    }

    @Test
    void shouldRejectSendWhenDestinationIsMissing() {

        StompHeaderAccessor accessor = authenticatedAccessor(
                StompCommand.SEND,
                null);

        assertThrows(
                IllegalArgumentException.class,
                () -> interceptor.preSend(
                        createMessage(accessor),
                        channel));

        verifyNoInteractions(authorizationService);
    }

    @Test
    void shouldRejectSendWhenExamIdIsZero() {

        StompHeaderAccessor accessor = authenticatedAccessor(
                StompCommand.SEND,
                "/app/exams/0/submit");

        when(authorizationService.canAccessExam(
                10L,
                "STUDENT",
                0L)).thenReturn(false);

        assertThrows(
                IllegalArgumentException.class,
                () -> interceptor.preSend(
                        createMessage(accessor),
                        channel));

        verify(authorizationService).canAccessExam(
                10L,
                "STUDENT",
                0L);
    }

    @Test
    void shouldRejectSendWhenExamIdIsNegative() {

        StompHeaderAccessor accessor = authenticatedAccessor(
                StompCommand.SEND,
                "/app/exams/-1/submit");

        assertThrows(
                IllegalArgumentException.class,
                () -> interceptor.preSend(
                        createMessage(accessor),
                        channel));

        verifyNoInteractions(authorizationService);
    }

    @Test
    void shouldRejectSubscriptionWhenDestinationIsMissing() {

        StompHeaderAccessor accessor = authenticatedAccessor(
                StompCommand.SUBSCRIBE,
                null);

        assertThrows(
                IllegalArgumentException.class,
                () -> interceptor.preSend(
                        createMessage(accessor),
                        channel));

        verifyNoInteractions(authorizationService);
    }

    @Test
    void shouldRejectConnectionWhenJwtContainsInvalidRole() {

        StompHeaderAccessor accessor = StompHeaderAccessor.create(
                StompCommand.CONNECT);

        accessor.addNativeHeader(
                "Authorization",
                "Bearer test-token");

        when(jwtService.extractUsername("test-token"))
                .thenReturn("student@example.com");

        when(jwtService.isTokenValid(
                "test-token",
                "student@example.com")).thenReturn(true);

        when(jwtService.extractUserId("test-token"))
                .thenReturn(10L);

        when(jwtService.extractRole("test-token"))
                .thenReturn("INVALID_ROLE");

        assertThrows(
                IllegalArgumentException.class,
                () -> interceptor.preSend(
                        createMessage(accessor),
                        channel));

        verifyNoInteractions(authorizationService);
    }
}
