
package com.examplatform.websocket;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.stereotype.Component;

@Component
public class WebSocketOutboundSecurityInterceptor
        implements ChannelInterceptor {

    private final WebSocketSessionSecurityService sessionSecurityService;

    public WebSocketOutboundSecurityInterceptor(
            WebSocketSessionSecurityService sessionSecurityService
    ) {
        this.sessionSecurityService = sessionSecurityService;
    }

    @Override
    public Message<?> preSend(
            Message<?> message,
            MessageChannel channel
    ) {
        SimpMessageType messageType =
                SimpMessageHeaderAccessor.getMessageType(
                        message.getHeaders()
                );

        // Preserve protocol control messages such as
        // CONNECT_ACK, ERROR, and HEARTBEAT.
        if (messageType != SimpMessageType.MESSAGE) {
            return message;
        }

        String sessionId =
                SimpMessageHeaderAccessor.getSessionId(
                        message.getHeaders()
                );

        // Reject outbound application messages unless
        // the destination WebSocket session is registered
        // and its account credentials are still valid.
        if (!sessionSecurityService.isSessionValid(sessionId)) {
            return null;
        }

        return message;
    }
}
