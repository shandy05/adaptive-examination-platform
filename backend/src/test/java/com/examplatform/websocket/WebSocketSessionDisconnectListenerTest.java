
package com.examplatform.websocket;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WebSocketSessionDisconnectListenerTest {

    @Mock
    private WebSocketSessionSecurityService sessionSecurityService;

    @Mock
    private SessionDisconnectEvent disconnectEvent;

    private WebSocketSessionDisconnectListener listener;

    @BeforeEach
    void setUp() {
        listener = new WebSocketSessionDisconnectListener(
                sessionSecurityService
        );
    }

    @Test
    void disconnectEventRemovesSession() {

        when(disconnectEvent.getSessionId())
                .thenReturn("session-123");

        listener.handleDisconnect(disconnectEvent);

        verify(sessionSecurityService)
                .remove("session-123");
    }

    @Test
    void duplicateDisconnectEventsAreHandled() {

        when(disconnectEvent.getSessionId())
                .thenReturn("session-456");

        listener.handleDisconnect(disconnectEvent);
        listener.handleDisconnect(disconnectEvent);

        verify(sessionSecurityService, times(2))
                .remove("session-456");
    }

    @Test
    void differentSessionsAreRemovedIndependently() {

        SessionDisconnectEvent firstEvent =
                mock(SessionDisconnectEvent.class);

        SessionDisconnectEvent secondEvent =
                mock(SessionDisconnectEvent.class);

        when(firstEvent.getSessionId())
                .thenReturn("session-A");

        when(secondEvent.getSessionId())
                .thenReturn("session-B");

        listener.handleDisconnect(firstEvent);
        listener.handleDisconnect(secondEvent);

        verify(sessionSecurityService)
                .remove("session-A");

        verify(sessionSecurityService)
                .remove("session-B");

        verify(sessionSecurityService, times(2))
                .remove(anyString());
    }
}
