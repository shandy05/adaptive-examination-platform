
package com.examplatform.websocket;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.MessageBuilder;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WebSocketOutboundSecurityInterceptorTest {

    private static final String SESSION_ID = "session-123";

    @Mock
    private WebSocketSessionSecurityService sessionSecurityService;

    @Mock
    private MessageChannel channel;

    private WebSocketOutboundSecurityInterceptor interceptor;

    @BeforeEach
    void setUp() {
        interceptor = new WebSocketOutboundSecurityInterceptor(
                sessionSecurityService
        );
    }

    private Message<byte[]> createMessage(
            SimpMessageType messageType,
            String sessionId
    ) {
        SimpMessageHeaderAccessor accessor =
                SimpMessageHeaderAccessor.create(messageType);

        if (sessionId != null) {
            accessor.setSessionId(sessionId);
        }

        return MessageBuilder.createMessage(
                "Test notification".getBytes(
                        StandardCharsets.UTF_8
                ),
                accessor.getMessageHeaders()
        );
    }

    @Test
    void validSessionReceivesNotification() {

        Message<?> message = createMessage(
                SimpMessageType.MESSAGE,
                SESSION_ID
        );

        when(sessionSecurityService.isSessionValid(SESSION_ID))
                .thenReturn(true);

        assertSame(
                message,
                interceptor.preSend(message, channel)
        );
    }

    @Test
    void revokedSessionCannotReceiveNotification() {

        Message<?> message = createMessage(
                SimpMessageType.MESSAGE,
                SESSION_ID
        );

        when(sessionSecurityService.isSessionValid(SESSION_ID))
                .thenReturn(false);

        assertNull(
                interceptor.preSend(message, channel)
        );
    }

    @Test
    void missingSessionIdIsRejected() {

        Message<?> message = createMessage(
                SimpMessageType.MESSAGE,
                null
        );

        when(sessionSecurityService.isSessionValid(null))
                .thenReturn(false);

        assertNull(
                interceptor.preSend(message, channel)
        );
    }

    @Test
    void connectionAcknowledgmentIsNotBlocked() {

        Message<?> message = createMessage(
                SimpMessageType.CONNECT_ACK,
                SESSION_ID
        );

        assertSame(
                message,
                interceptor.preSend(message, channel)
        );

        verifyNoInteractions(sessionSecurityService);
    }

    @Test
    void heartbeatIsNotBlocked() {

        Message<?> message = createMessage(
                SimpMessageType.HEARTBEAT,
                SESSION_ID
        );

        assertSame(
                message,
                interceptor.preSend(message, channel)
        );

        verifyNoInteractions(sessionSecurityService);
    }
}
