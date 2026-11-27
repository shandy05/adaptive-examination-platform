
package com.examplatform.websocket;

import com.examplatform.security.JwtService;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.time.Instant;
import java.util.List;

@Component
public class WebSocketSessionValidationInterceptor
        implements ChannelInterceptor {

    private final WebSocketSessionSecurityService sessionSecurityService;
    private final JwtService jwtService;

    public WebSocketSessionValidationInterceptor(
            WebSocketSessionSecurityService sessionSecurityService,
            JwtService jwtService
    ) {
        this.sessionSecurityService = sessionSecurityService;
        this.jwtService = jwtService;
    }

    @Override
    public Message<?> preSend(
            Message<?> message,
            MessageChannel channel
    ) {
        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(
                        message,
                        StompHeaderAccessor.class
                );

        if (accessor == null) {
            return message;
        }

        StompCommand command = accessor.getCommand();

        if (command == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(command)) {
            registerSession(accessor);

        } else if (StompCommand.SUBSCRIBE.equals(command)
                || StompCommand.SEND.equals(command)) {
            validateSession(accessor);

        } else if (StompCommand.DISCONNECT.equals(command)) {
            sessionSecurityService.remove(
                    accessor.getSessionId()
            );
        }

        return message;
    }

    private void registerSession(
            StompHeaderAccessor accessor
    ) {
        String sessionId = accessor.getSessionId();
        Principal principal = accessor.getUser();

        if (sessionId == null || sessionId.isBlank()
                || !(principal instanceof WebSocketUserPrincipal user)) {
            throw new IllegalArgumentException(
                    "Unauthenticated WebSocket connection"
            );
        }

        List<String> authorizationHeaders =
                accessor.getNativeHeader("Authorization");

        if (authorizationHeaders == null
                || authorizationHeaders.size() != 1) {
            throw new IllegalArgumentException(
                    "Missing or duplicate Authorization header"
            );
        }

        String authorizationHeader =
                authorizationHeaders.get(0);

        if (authorizationHeader == null
                || !authorizationHeader.startsWith("Bearer ")) {
            throw new IllegalArgumentException(
                    "Invalid Authorization header"
            );
        }

        String token = authorizationHeader.substring(7);

        long tokenVersion =
                jwtService.extractTokenVersion(token);

        Instant expiration =
                jwtService.extractExpiration(token);

        if (expiration == null
                || !expiration.isAfter(Instant.now())) {
            throw new IllegalArgumentException(
                    "WebSocket JWT has expired"
            );
        }

        // The preceding authentication interceptor
        // verifies the JWT and database identity.
        sessionSecurityService.register(
                sessionId,
                user,
                tokenVersion,
                expiration
        );

        if (!sessionSecurityService.isPrincipalValid(
                sessionId,
                user
        )) {
            sessionSecurityService.remove(sessionId);

            throw new IllegalArgumentException(
                    "WebSocket session credentials are invalid or revoked"
            );
        }
    }

    private void validateSession(
            StompHeaderAccessor accessor
    ) {
        String sessionId = accessor.getSessionId();
        Principal principal = accessor.getUser();

        if (!(principal instanceof WebSocketUserPrincipal user)
                || !sessionSecurityService.isPrincipalValid(
                        sessionId,
                        user
                )) {
            throw new IllegalArgumentException(
                    "WebSocket session has expired or been revoked"
            );
        }
    }
}
