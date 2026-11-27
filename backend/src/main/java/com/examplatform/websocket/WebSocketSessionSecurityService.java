
package com.examplatform.websocket;

import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

@Service
public class WebSocketSessionSecurityService {

        private final UserRepository userRepository;
        private final Supplier<Instant> currentTime;

        private final Map<String, SessionIdentity> sessions = new ConcurrentHashMap<>();

        @Autowired
        public WebSocketSessionSecurityService(
                        UserRepository userRepository) {
                this(userRepository, Instant::now);
        }

        // Allows deterministic expiration tests.
        WebSocketSessionSecurityService(
                        UserRepository userRepository,
                        Supplier<Instant> currentTime) {
                this.userRepository = Objects.requireNonNull(userRepository);

                this.currentTime = Objects.requireNonNull(currentTime);
        }

        public void register(
                        String sessionId,
                        WebSocketUserPrincipal principal,
                        long tokenVersion,
                        Instant expiresAt) {
                if (sessionId == null || sessionId.isBlank()
                                || principal == null
                                || principal.getUserId() == null
                                || principal.getUserId() <= 0
                                || principal.getEmail() == null
                                || principal.getEmail().isBlank()
                                || principal.getRole() == null
                                || tokenVersion < 0
                                || expiresAt == null
                                || !expiresAt.isAfter(currentTime.get())) {

                        throw new IllegalArgumentException(
                                        "Invalid or expired WebSocket session identity");
                }

                Role role;

                try {
                        role = Role.valueOf(principal.getRole());
                } catch (IllegalArgumentException exception) {
                        throw new IllegalArgumentException(
                                        "Invalid WebSocket user role",
                                        exception);
                }

                SessionIdentity identity = new SessionIdentity(
                                principal.getUserId(),
                                principal.getEmail().toLowerCase(Locale.ROOT),
                                role,
                                tokenVersion,
                                expiresAt);

                sessions.put(sessionId, identity);
        }

        public boolean isSessionValid(String sessionId) {

                if (sessionId == null || sessionId.isBlank()) {
                        return false;
                }

                SessionIdentity identity = sessions.get(sessionId);

                if (identity == null) {
                        return false;
                }

                // Expiration applies even when the underlying
                // WebSocket connection remains open.
                if (!identity.expiresAt().isAfter(currentTime.get())) {
                        sessions.remove(sessionId, identity);
                        return false;
                }

                AppUser user = userRepository
                                .findById(identity.userId())
                                .orElse(null);

                if (user == null
                                || user.getId() == null
                                || !user.isEnabled()) {
                        return false;
                }

                return user.getId().equals(identity.userId())
                                && user.getEmail() != null
                                && user.getEmail().equalsIgnoreCase(
                                                identity.email())
                                && user.getRole() == identity.role()
                                && user.getTokenVersion() == identity.tokenVersion()
                                && identity.expiresAt().isAfter(
                                                currentTime.get());
        }

        public boolean isPrincipalValid(
                        String sessionId,
                        WebSocketUserPrincipal principal) {
                if (principal == null || sessionId == null) {
                        return false;
                }

                SessionIdentity identity = sessions.get(sessionId);

                if (identity == null) {
                        return false;
                }

                boolean principalMatches = identity.userId().equals(principal.getUserId())
                                && principal.getEmail() != null
                                && identity.email().equalsIgnoreCase(
                                                principal.getEmail())
                                && identity.role().name().equals(
                                                principal.getRole());

                return principalMatches
                                && isSessionValid(sessionId);
        }

        public void remove(String sessionId) {
                if (sessionId != null) {
                        sessions.remove(sessionId);
                }
        }

        private record SessionIdentity(
                        Long userId,
                        String email,
                        Role role,
                        long tokenVersion,
                        Instant expiresAt) {
        }
}
