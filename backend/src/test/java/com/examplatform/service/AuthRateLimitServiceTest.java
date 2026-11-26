
package com.examplatform.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.junit.jupiter.api.Assertions.*;

class AuthRateLimitServiceTest {

    private MutableClock clock;
    private AuthRateLimitService rateLimitService;

    @BeforeEach
    void setUp() {

        clock = new MutableClock();

        rateLimitService = new AuthRateLimitService(
                clock,
                "");
    }

    @Test
    void allowsFiveLoginAttempts() {

        for (int attempt = 0; attempt < 5; attempt++) {
            assertDoesNotThrow(() -> rateLimitService.recordLoginAttempt(
                    "student@example.com"));
        }
    }

    @Test
    void blocksSixthLoginAttempt() {

        for (int attempt = 0; attempt < 5; attempt++) {
            rateLimitService.recordLoginAttempt(
                    "student@example.com");
        }

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> rateLimitService
                        .recordLoginAttempt(
                                "student@example.com"));

        assertEquals(
                429,
                exception.getStatusCode().value());
    }

    @Test
    void loginEmailIsCaseInsensitive() {

        for (int attempt = 0; attempt < 5; attempt++) {
            rateLimitService.recordLoginAttempt(
                    "Student@Example.com");
        }

        assertThrows(
                ResponseStatusException.class,
                () -> rateLimitService.recordLoginAttempt(
                        "student@example.com"));
    }

    @Test
    void successfulLoginClearsAttempts() {

        for (int attempt = 0; attempt < 5; attempt++) {
            rateLimitService.recordLoginAttempt(
                    "student@example.com");
        }

        rateLimitService.clearLoginAttempts(
                "student@example.com");

        assertDoesNotThrow(() -> rateLimitService.recordLoginAttempt(
                "student@example.com"));
    }

    @Test
    void loginLimitExpiresAfterFifteenMinutes() {

        for (int attempt = 0; attempt < 5; attempt++) {
            rateLimitService.recordLoginAttempt(
                    "student@example.com");
        }

        clock.advance(Duration.ofMinutes(16));

        assertDoesNotThrow(() -> rateLimitService.recordLoginAttempt(
                "student@example.com"));
    }

    @Test
    void registrationIsLimitedPerIp() {

        MockHttpServletRequest request = new MockHttpServletRequest();

        request.setRemoteAddr("203.0.113.10");

        for (int attempt = 0; attempt < 5; attempt++) {
            rateLimitService.recordRegistrationRequest(
                    request);
        }

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> rateLimitService
                        .recordRegistrationRequest(request));

        assertEquals(
                429,
                exception.getStatusCode().value());
    }

    @Test
    void differentRegistrationIpsHaveSeparateLimits() {

        MockHttpServletRequest first = new MockHttpServletRequest();

        first.setRemoteAddr("203.0.113.10");

        MockHttpServletRequest second = new MockHttpServletRequest();

        second.setRemoteAddr("203.0.113.11");

        for (int attempt = 0; attempt < 5; attempt++) {
            rateLimitService.recordRegistrationRequest(
                    first);
        }

        assertDoesNotThrow(() -> rateLimitService.recordRegistrationRequest(
                second));
    }

    @Test
    void untrustedForwardedIpHeaderIsIgnored() {

        MockHttpServletRequest request = new MockHttpServletRequest();

        request.setRemoteAddr("203.0.113.10");

        request.addHeader(
                "X-Real-IP",
                "198.51.100.20");

        for (int attempt = 0; attempt < 5; attempt++) {
            rateLimitService.recordRegistrationRequest(
                    request);
        }

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> rateLimitService
                        .recordRegistrationRequest(request));

        assertEquals(
                429,
                exception.getStatusCode().value());
    }

    @Test
    void trustedProxyUsesClientIpHeader() {

        AuthRateLimitService trustedService = new AuthRateLimitService(
                clock,
                "localhost");

        MockHttpServletRequest first = new MockHttpServletRequest();

        first.setRemoteAddr("127.0.0.1");

        first.addHeader(
                "X-Real-IP",
                "198.51.100.20");

        MockHttpServletRequest second = new MockHttpServletRequest();

        second.setRemoteAddr("127.0.0.1");

        second.addHeader(
                "X-Real-IP",
                "198.51.100.21");

        for (int attempt = 0; attempt < 5; attempt++) {
            trustedService.recordRegistrationRequest(
                    first);
        }

        assertThrows(
                ResponseStatusException.class,
                () -> trustedService
                        .recordRegistrationRequest(first));

        assertDoesNotThrow(() -> trustedService.recordRegistrationRequest(
                second));
    }

    private static class MutableClock extends Clock {

        private Instant instant = Instant.parse("2026-11-26T10:00:00Z");

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return Clock.fixed(instant, zone);
        }

        @Override
        public Instant instant() {
            return instant;
        }

        void advance(Duration duration) {
            instant = instant.plus(duration);
        }
    }
}
