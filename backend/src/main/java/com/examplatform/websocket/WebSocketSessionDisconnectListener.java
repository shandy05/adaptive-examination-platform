
package com.examplatform.websocket;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Component
public class WebSocketSessionDisconnectListener {

    private final WebSocketSessionSecurityService sessionSecurityService;

    public WebSocketSessionDisconnectListener(
            WebSocketSessionSecurityService sessionSecurityService
    ) {
        this.sessionSecurityService = sessionSecurityService;
    }

    @EventListener
    public void handleDisconnect(SessionDisconnectEvent event) {
        sessionSecurityService.remove(event.getSessionId());
    }
}
