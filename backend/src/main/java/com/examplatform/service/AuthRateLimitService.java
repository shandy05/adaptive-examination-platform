
package com.examplatform.service;

import jakarta.servlet.http.HttpServletRequest;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

@Service
public class AuthRateLimitService {

    private static final int MAX_ATTEMPTS = 5;

    private static final long WINDOW_MILLIS = Duration.ofMinutes(15).toMillis();

    private static final int MAX_BUCKETS = 20_000;

    private final Clock clock;
    private final String trustedProxyHost;

    private final ConcurrentHashMap<String, RateWindow> loginAttempts = new ConcurrentHashMap<>();

    private final ConcurrentHashMap<String, RateWindow> registrationAttempts = new ConcurrentHashMap<>();

    @Autowired
    public AuthRateLimitService(
            @Value("${app.rate-limit.trusted-proxy-host:}") String trustedProxyHost) {

        this(Clock.systemUTC(), trustedProxyHost);
    }

    AuthRateLimitService(
            Clock clock,
            String trustedProxyHost) {

        this.clock = Objects.requireNonNull(clock);
        this.trustedProxyHost = trustedProxyHost == null
                ? ""
                : trustedProxyHost.trim();
    }

    public void recordLoginAttempt(String email) {

        String normalizedEmail = normalizeEmail(email);

        String key = hash(normalizedEmail);

        enforceLimit(
                loginAttempts,
                key,
                "Too many login attempts. Please try again in 15 minutes.");
    }

    public void clearLoginAttempts(String email) {

        String normalizedEmail = normalizeEmail(email);

        loginAttempts.remove(hash(normalizedEmail));
    }

    public void recordRegistrationRequest(
            HttpServletRequest request) {

        String clientIp = resolveClientIp(request);

        enforceLimit(
                registrationAttempts,
                hash(clientIp),
                "Too many registration requests. Please try again in 15 minutes.");
    }

    private void enforceLimit(
            ConcurrentHashMap<String, RateWindow> buckets,
            String key,
            String errorMessage) {

        long now = clock.millis();

        // Bound memory usage in the single-instance limiter.
        if (buckets.size() >= MAX_BUCKETS
                && !buckets.containsKey(key)) {

            removeExpiredBuckets(buckets, now);

            if (buckets.size() >= MAX_BUCKETS) {
                throw tooManyRequests(errorMessage);
            }
        }

        AtomicBoolean denied = new AtomicBoolean(false);

        buckets.compute(key, (ignored, previous) -> {

            if (previous == null
                    || now - previous.startedAtMillis() >= WINDOW_MILLIS) {

                return new RateWindow(now, 1);
            }

            if (previous.attempts() >= MAX_ATTEMPTS) {

                denied.set(true);
                return previous;
            }

            return new RateWindow(
                    previous.startedAtMillis(),
                    previous.attempts() + 1);
        });

        if (denied.get()) {
            throw tooManyRequests(errorMessage);
        }
    }

    private void removeExpiredBuckets(
            ConcurrentHashMap<String, RateWindow> buckets,
            long now) {

        buckets.entrySet().removeIf(entry -> now - entry.getValue().startedAtMillis() >= WINDOW_MILLIS);
    }

    private ResponseStatusException tooManyRequests(
            String message) {

        return new ResponseStatusException(
                HttpStatus.TOO_MANY_REQUESTS,
                message);
    }

    private String resolveClientIp(
            HttpServletRequest request) {

        String remoteAddress = request.getRemoteAddr();

        if (remoteAddress == null
                || remoteAddress.isBlank()) {

            remoteAddress = "unknown";
        }

        // Only accept the proxy's reported client address
        // when the immediate caller is the configured
        // trusted reverse proxy.
        if (!isTrustedProxy(remoteAddress)) {
            return remoteAddress;
        }

        String realIp = request.getHeader("X-Real-IP");

        if (isValidIpHeader(realIp)) {
            return realIp.trim();
        }

        return remoteAddress;
    }

    private boolean isTrustedProxy(String remoteAddress) {

        if (trustedProxyHost.isBlank()) {
            return false;
        }

        try {
            return Arrays.stream(
                    InetAddress.getAllByName(
                            trustedProxyHost))
                    .anyMatch(address -> address.getHostAddress()
                            .equals(remoteAddress));

        } catch (UnknownHostException exception) {
            return false;
        }
    }

    private boolean isValidIpHeader(String value) {

        if (value == null) {
            return false;
        }

        String address = value.trim();

        return !address.isEmpty()
                && address.length() <= 45
                && address.matches("[0-9a-fA-F:.]+")
                && (address.contains(".")
                        || address.contains(":"));
    }

    private String normalizeEmail(String email) {

        return email == null
                ? ""
                : email.trim().toLowerCase(Locale.ROOT);
    }

    private String hash(String value) {

        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");

            byte[] result = digest.digest(
                    value.getBytes(StandardCharsets.UTF_8));

            return HexFormat.of().formatHex(result);

        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(
                    "SHA-256 is unavailable",
                    exception);
        }
    }

    private record RateWindow(
            long startedAtMillis,
            int attempts) {
    }
}
