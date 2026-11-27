
package com.examplatform.security;

import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import javax.crypto.SecretKey;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceExpirationTest {

    private static final String TEST_SECRET =
            "ExamSphere-JWT-Expiration-Test-Secret-2026-Only-Not-For-Production";

    private final JwtService jwtService =
            new JwtService(TEST_SECRET);

    @Test
    void generatedTokenHas24HourExpiration() {

        AppUser user = new AppUser();

        ReflectionTestUtils.setField(user, "id", 100L);

        user.setEmail("admin@example.com");
        user.setRole(Role.ADMIN);

        Instant beforeGeneration = Instant.now();

        String token = jwtService.generateToken(user);

        Instant expiration =
                jwtService.extractExpiration(token);

        Instant afterGeneration = Instant.now();

        assertNotNull(expiration);

        assertTrue(
                expiration.isAfter(
                        beforeGeneration.plus(
                                23,
                                ChronoUnit.HOURS
                        )
                )
        );

        assertTrue(
                expiration.isBefore(
                        afterGeneration.plus(
                                25,
                                ChronoUnit.HOURS
                        )
                )
        );
    }

    @Test
    void tokenWithoutExpirationIsRejected() {

        SecretKey key = Keys.hmacShaKeyFor(
                TEST_SECRET.getBytes(
                        StandardCharsets.UTF_8
                )
        );

        String token = Jwts.builder()
                .subject("admin@example.com")
                .signWith(key)
                .compact();

        assertThrows(
                IllegalArgumentException.class,
                () -> jwtService.extractExpiration(token)
        );
    }
}
