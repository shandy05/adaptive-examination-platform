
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

import java.util.ArrayList;
import java.util.List;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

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
                                () -> rateLimitService.recordLoginAttempt(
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
                                () -> rateLimitService.recordRegistrationRequest(
                                                request));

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
                                () -> rateLimitService.recordRegistrationRequest(
                                                request));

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
                                () -> trustedService.recordRegistrationRequest(
                                                first));

                assertDoesNotThrow(() -> trustedService.recordRegistrationRequest(
                                second));
        }

        /*
         * NEW TEST 1
         *
         * Twenty simultaneous requests for the same account
         * must not bypass the five-attempt limit.
         *
         * ConcurrentHashMap.compute() should provide
         * atomic updates for each email bucket.
         */
        @Test
        void concurrentLoginRequestsAllowOnlyFiveAttempts()
                        throws Exception {

                int totalRequests = 20;

                ExecutorService executor = Executors.newFixedThreadPool(totalRequests);

                CountDownLatch startSignal = new CountDownLatch(1);

                List<Future<Integer>> futures = new ArrayList<>();

                try {
                        for (int i = 0; i < totalRequests; i++) {

                                futures.add(executor.submit(() -> {

                                        startSignal.await();

                                        try {
                                                rateLimitService.recordLoginAttempt(
                                                                "concurrent@example.com");

                                                return 200;

                                        } catch (ResponseStatusException exception) {
                                                return exception.getStatusCode().value();
                                        }
                                }));
                        }

                        startSignal.countDown();

                        int allowed = 0;
                        int rejected = 0;

                        for (Future<Integer> future : futures) {

                                int status = future.get(15, TimeUnit.SECONDS);

                                if (status == 200) {
                                        allowed++;

                                } else if (status == 429) {
                                        rejected++;

                                } else {
                                        fail(
                                                        "Unexpected status: " + status);
                                }
                        }

                        assertEquals(
                                        5,
                                        allowed,
                                        "Exactly five simultaneous attempts should be allowed");

                        assertEquals(
                                        15,
                                        rejected,
                                        "The remaining attempts must be rate-limited");

                } finally {
                        executor.shutdownNow();
                }
        }

        /*
         * NEW TEST 2
         *
         * Registration requests must become available
         * again after the rate-limit window expires.
         */
        @Test
        void registrationLimitExpiresAfterFifteenMinutes() {

                MockHttpServletRequest request = new MockHttpServletRequest();

                request.setRemoteAddr("203.0.113.30");

                for (int attempt = 0; attempt < 5; attempt++) {
                        rateLimitService.recordRegistrationRequest(
                                        request);
                }

                ResponseStatusException blocked = assertThrows(
                                ResponseStatusException.class,
                                () -> rateLimitService.recordRegistrationRequest(
                                                request));

                assertEquals(
                                429,
                                blocked.getStatusCode().value());

                clock.advance(Duration.ofMinutes(15));

                assertDoesNotThrow(() -> rateLimitService.recordRegistrationRequest(
                                request));
        }

        /*
         * NEW TEST 3
         *
         * A trusted proxy must not accept malformed
         * X-Real-IP values as distinct client addresses.
         *
         * If the header is malformed, the limiter should
         * use the immediate remote address instead.
         *
         * Different malformed headers must therefore
         * share the same fallback rate-limit bucket.
         *
         * This test is intended to expose insufficient
         * IP-address validation.
         */
        @Test
        void malformedTrustedProxyIpHeadersCannotBypassLimit() {

                AuthRateLimitService trustedService = new AuthRateLimitService(
                                clock,
                                "localhost");

                MockHttpServletRequest first = new MockHttpServletRequest();

                first.setRemoteAddr("127.0.0.1");

                first.addHeader(
                                "X-Real-IP",
                                "999.999.999.999");

                MockHttpServletRequest second = new MockHttpServletRequest();

                second.setRemoteAddr("127.0.0.1");

                second.addHeader(
                                "X-Real-IP",
                                "888.888.888.888");

                for (int attempt = 0; attempt < 5; attempt++) {
                        trustedService.recordRegistrationRequest(
                                        first);
                }

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> trustedService.recordRegistrationRequest(
                                                second),
                                "Malformed client IP headers must not bypass the limit");

                assertEquals(
                                429,
                                exception.getStatusCode().value());
        }

        /*
         * Test clock.
         *
         * Allows time-window tests to advance time
         * without sleeping or introducing delays.
         */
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
