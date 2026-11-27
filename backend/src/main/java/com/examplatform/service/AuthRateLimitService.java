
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

    private static final long WINDOW_MILLIS =
            Duration.ofMinutes(15).toMillis();

    private static final int MAX_BUCKETS = 20_000;

    private final Clock clock;
    private final String trustedProxyHost;

    private final ConcurrentHashMap<String, RateWindow>
            loginAttempts = new ConcurrentHashMap<>();

    private final ConcurrentHashMap<String, RateWindow>
            registrationAttempts = new ConcurrentHashMap<>();

    @Autowired
    public AuthRateLimitService(
            @Value("${app.rate-limit.trusted-proxy-host:}")
            String trustedProxyHost) {

        this(Clock.systemUTC(), trustedProxyHost);
    }

    AuthRateLimitService(
            Clock clock,
            String trustedProxyHost) {

        this.clock = Objects.requireNonNull(clock);

        this.trustedProxyHost =
                trustedProxyHost == null
                        ? ""
                        : trustedProxyHost.trim();
    }

    public void recordLoginAttempt(String email) {

        String normalizedEmail =
                normalizeEmail(email);

        String key = hash(normalizedEmail);

        enforceLimit(
                loginAttempts,
                key,
                "Too many login attempts. Please try again in 15 minutes.");
    }

    public void clearLoginAttempts(String email) {

        String normalizedEmail =
                normalizeEmail(email);

        loginAttempts.remove(
                hash(normalizedEmail));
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

        /*
         * Keep the in-memory bucket count bounded
         * during ordinary single-instance operation.
         *
         * This size check is not globally atomic
         * across different keys. A shared limiter
         * or gateway is recommended when scaling.
         */
        if (buckets.size() >= MAX_BUCKETS
                && !buckets.containsKey(key)) {

            removeExpiredBuckets(buckets, now);

            if (buckets.size() >= MAX_BUCKETS) {
                throw tooManyRequests(errorMessage);
            }
        }

        AtomicBoolean denied =
                new AtomicBoolean(false);

        /*
         * ConcurrentHashMap.compute() performs
         * atomic updates for a particular key.
         */
        buckets.compute(key, (ignored, previous) -> {

            if (previous == null
                    || now - previous.startedAtMillis()
                            >= WINDOW_MILLIS) {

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

        buckets.entrySet().removeIf(entry ->
                now - entry.getValue().startedAtMillis()
                        >= WINDOW_MILLIS);
    }

    private ResponseStatusException tooManyRequests(
            String message) {

        return new ResponseStatusException(
                HttpStatus.TOO_MANY_REQUESTS,
                message);
    }

    /*
     * Resolve the client IP safely.
     *
     * Never trust X-Real-IP unless the direct
     * connection comes from the configured
     * trusted reverse proxy.
     *
     * If the header is malformed, use the
     * direct remote address instead.
     */
    private String resolveClientIp(
            HttpServletRequest request) {

        String remoteAddress =
                request.getRemoteAddr();

        if (remoteAddress == null
                || remoteAddress.isBlank()) {

            remoteAddress = "unknown";
        }

        if (!isTrustedProxy(remoteAddress)) {
            return remoteAddress;
        }

        String forwardedAddress =
                normalizeIpLiteral(
                        request.getHeader("X-Real-IP"));

        if (forwardedAddress != null) {
            return forwardedAddress;
        }

        return remoteAddress;
    }

    /*
     * Verify that the immediate connection
     * originates from the configured proxy.
     */
    private boolean isTrustedProxy(
            String remoteAddress) {

        if (trustedProxyHost.isBlank()) {
            return false;
        }

        try {
            return Arrays.stream(
                    InetAddress.getAllByName(
                            trustedProxyHost))
                    .anyMatch(address ->
                            address.getHostAddress()
                                    .equals(remoteAddress));

        } catch (UnknownHostException exception) {
            return false;
        }
    }

    /*
     * Validate and normalize an IP literal.
     *
     * Valid examples:
     *   203.0.113.10
     *   2001:db8::1
     *   ::1
     *
     * Invalid examples:
     *   999.999.999.999
     *   888.888.888.888
     *   attacker.example.com
     *   203.0.113.10,198.51.100.20
     *
     * Normalization ensures equivalent valid
     * representations share a rate-limit key.
     */
    private String normalizeIpLiteral(
            String value) {

        if (value == null) {
            return null;
        }

        String address = value.trim();

        if (address.isEmpty()
                || address.length() > 45) {

            return null;
        }

        /*
         * IPv6 literals contain a colon.
         *
         * Restrict characters to numeric address
         * syntax before passing the value to Java's
         * IP address parser.
         *
         * This prevents accepting hostnames.
         */
        if (address.contains(":")) {

            if (!address.matches("[0-9a-fA-F:.]+")) {
                return null;
            }

            try {
                InetAddress parsed =
                        InetAddress.getByName(address);

                return parsed.getHostAddress();

            } catch (UnknownHostException exception) {
                return null;
            }
        }

        /*
         * Strict IPv4 validation.
         *
         * Require exactly four decimal octets.
         * Each octet must be between 0 and 255.
         *
         * Reject leading zeros to avoid multiple
         * textual representations of one address.
         */
        String[] octets =
                address.split("\\.", -1);

        if (octets.length != 4) {
            return null;
        }

        StringBuilder normalized =
                new StringBuilder();

        for (int index = 0;
                index < octets.length;
                index++) {

            String octet = octets[index];

            if (!octet.matches("[0-9]{1,3}")) {
                return null;
            }

            if (octet.length() > 1
                    && octet.startsWith("0")) {

                return null;
            }

            int number = Integer.parseInt(octet);

            if (number > 255) {
                return null;
            }

            if (index > 0) {
                normalized.append('.');
            }

            normalized.append(number);
        }

        return normalized.toString();
    }

    private String normalizeEmail(String email) {

        return email == null
                ? ""
                : email.trim().toLowerCase(Locale.ROOT);
    }

    private String hash(String value) {

        try {
            MessageDigest digest =
                    MessageDigest.getInstance("SHA-256");

            byte[] result = digest.digest(
                    value.getBytes(
                            StandardCharsets.UTF_8));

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
