
package com.examplatform.websocket;

import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;
import com.examplatform.security.JwtService;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class WebSocketAuthInterceptor implements ChannelInterceptor {

        private static final Pattern EXAM_DESTINATION_PATTERN = Pattern.compile(
                        "^/topic/exams/(\\d+)(?:/(submissions|progress))?$");

        private static final Pattern SEND_DESTINATION_PATTERN = Pattern.compile(
                        "^/app/exams/(\\d+)/(submit|progress)$");

        private final JwtService jwtService;
        private final UserRepository userRepository;
        private final ExamWebSocketAuthorizationService authorizationService;

        public WebSocketAuthInterceptor(
                        JwtService jwtService,
                        UserRepository userRepository,
                        ExamWebSocketAuthorizationService authorizationService) {
                this.jwtService = jwtService;
                this.userRepository = userRepository;
                this.authorizationService = authorizationService;
        }

        @Override
        public Message<?> preSend(
                        Message<?> message,
                        MessageChannel channel) {
                StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(
                                message,
                                StompHeaderAccessor.class);

                if (accessor == null) {
                        return message;
                }

                StompCommand command = accessor.getCommand();

                if (StompCommand.CONNECT.equals(command)) {
                        authenticateConnection(accessor);
                }

                if (StompCommand.SUBSCRIBE.equals(command)) {
                        authorizeSubscription(accessor);
                }

                if (StompCommand.SEND.equals(command)) {
                        authorizeSend(accessor);
                }

                return message;
        }

        private void authenticateConnection(
                        StompHeaderAccessor accessor) {
                List<String> authorizationHeaders = accessor.getNativeHeader("Authorization");

                if (authorizationHeaders == null
                                || authorizationHeaders.size() != 1) {
                        throw new IllegalArgumentException(
                                        "Exactly one Authorization header is required");
                }

                String authorizationHeader = authorizationHeaders.get(0);

                if (authorizationHeader == null
                                || !authorizationHeader.startsWith("Bearer ")) {
                        throw new IllegalArgumentException(
                                        "Invalid Authorization header");
                }

                String token = authorizationHeader.substring(7);

                String username = jwtService.extractUsername(token);

                if (username == null
                                || username.isBlank()
                                || !jwtService.isTokenValid(token, username)) {
                        throw new IllegalArgumentException(
                                        "Invalid or expired JWT token");
                }

                Long userId = jwtService.extractUserId(token);
                String tokenRole = jwtService.extractRole(token);

                // New JWT revocation check.
                long tokenVersion = jwtService.extractTokenVersion(token);

                AppUser databaseUser = userRepository
                                .findById(userId)
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "User account does not exist"));

                if (!databaseUser.isEnabled()) {
                        throw new IllegalArgumentException(
                                        "User account is disabled");
                }

                if (databaseUser.getEmail() == null
                                || !databaseUser.getEmail()
                                                .equalsIgnoreCase(username)) {
                        throw new IllegalArgumentException(
                                        "JWT identity does not match the user account");
                }

                Role databaseRole = databaseUser.getRole();

                if (databaseRole == null
                                || !databaseRole.name().equals(tokenRole)) {
                        throw new IllegalArgumentException(
                                        "JWT role does not match the current user role");
                }

                // Reject tokens issued before a password change.
                if (tokenVersion != databaseUser.getTokenVersion()) {
                        throw new IllegalArgumentException(
                                        "WebSocket session credentials have been revoked");
                }

                Principal principal = new WebSocketUserPrincipal(
                                databaseUser.getId(),
                                databaseUser.getEmail(),
                                databaseRole.name());

                accessor.setUser(principal);
        }

        private void authorizeSubscription(
                        StompHeaderAccessor accessor) {
                Principal principal = accessor.getUser();

                if (!(principal instanceof WebSocketUserPrincipal user)) {
                        throw new IllegalArgumentException(
                                        "Unauthenticated WebSocket subscription");
                }

                String destination = accessor.getDestination();

                if (destination == null) {
                        throw new IllegalArgumentException(
                                        "Missing subscription destination");
                }

                if ("/user/queue/notifications".equals(destination)) {
                        return;
                }

                Matcher matcher = EXAM_DESTINATION_PATTERN.matcher(destination);

                if (!matcher.matches()) {
                        throw new IllegalArgumentException(
                                        "Subscription destination is not allowed");
                }

                Long examId;

                try {
                        examId = Long.valueOf(matcher.group(1));
                } catch (NumberFormatException exception) {
                        throw new IllegalArgumentException(
                                        "Invalid exam ID",
                                        exception);
                }

                String destinationType = matcher.group(2);

                boolean sensitiveDestination = "submissions".equals(destinationType)
                                || "progress".equals(destinationType);

                if (sensitiveDestination
                                && Role.STUDENT.name().equals(user.getRole())) {
                        throw new IllegalArgumentException(
                                        "Students cannot access submission or progress broadcasts");
                }

                boolean allowed = authorizationService.canAccessExam(
                                user.getUserId(),
                                user.getRole(),
                                examId);

                if (!allowed) {
                        throw new IllegalArgumentException(
                                        "You are not authorized to access this exam");
                }
        }

        private void authorizeSend(
                        StompHeaderAccessor accessor) {
                Principal principal = accessor.getUser();

                if (!(principal instanceof WebSocketUserPrincipal user)) {
                        throw new IllegalArgumentException(
                                        "Unauthenticated WebSocket message");
                }

                if (!Role.STUDENT.name().equals(user.getRole())) {
                        throw new IllegalArgumentException(
                                        "Only students can send exam messages");
                }

                String destination = accessor.getDestination();

                if (destination == null) {
                        throw new IllegalArgumentException(
                                        "Missing message destination");
                }

                Matcher matcher = SEND_DESTINATION_PATTERN.matcher(destination);

                if (!matcher.matches()) {
                        throw new IllegalArgumentException(
                                        "Message destination is not allowed");
                }

                Long examId;

                try {
                        examId = Long.valueOf(matcher.group(1));
                } catch (NumberFormatException exception) {
                        throw new IllegalArgumentException(
                                        "Invalid exam ID",
                                        exception);
                }

                boolean allowed = authorizationService.canAccessExam(
                                user.getUserId(),
                                user.getRole(),
                                examId);

                if (!allowed) {
                        throw new IllegalArgumentException(
                                        "You are not authorized to send messages for this exam");
                }
        }
}
