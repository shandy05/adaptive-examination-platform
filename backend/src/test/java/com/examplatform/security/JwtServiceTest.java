
package com.examplatform.security;

import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;

import io.jsonwebtoken.Jwts;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private static final String SECRET = "ExamSphereTestSecretKeyForJwtSigning2026Secure";

    private JwtService jwtService;
    private SecretKey signingKey;

    @BeforeEach
    void setUp() {

        jwtService = new JwtService(SECRET);

        signingKey = new SecretKeySpec(
                SECRET.getBytes(StandardCharsets.UTF_8),
                "HmacSHA256");
    }

    @Test
    void generateTokenShouldContainCorrectUserDetails() {

        AppUser user = new AppUser();
        user.setEmail("student@example.com");
        user.setRole(Role.STUDENT);

        ReflectionTestUtils.setField(user, "id", 10L);

        String token = jwtService.generateToken(user);

        assertEquals("student@example.com",
                jwtService.extractUsername(token));

        assertEquals(10L,
                jwtService.extractUserId(token));

        assertEquals("STUDENT",
                jwtService.extractRole(token));
    }

    @Test
    void extractUserIdShouldAcceptPositiveId() {

        String token = createToken(10L);

        assertEquals(10L, jwtService.extractUserId(token));
    }

    @Test
    void extractUserIdShouldRejectZero() {

        String token = createToken(0L);

        assertThrows(
                IllegalArgumentException.class,
                () -> jwtService.extractUserId(token));
    }

    @Test
    void extractUserIdShouldRejectNegativeId() {

        String token = createToken(-5L);

        assertThrows(
                IllegalArgumentException.class,
                () -> jwtService.extractUserId(token));
    }

    @Test
    void extractUserIdShouldRejectFractionalId() {

        String token = createToken(10.5);

        assertThrows(
                IllegalArgumentException.class,
                () -> jwtService.extractUserId(token));
    }

    @Test
    void extractUserIdShouldRejectMissingClaim() {

        String token = createTokenWithoutUserId();

        assertThrows(
                IllegalArgumentException.class,
                () -> jwtService.extractUserId(token));
    }

    @Test
    void extractRoleShouldRejectMissingRole() {

        String token = Jwts.builder()
                .subject("student@example.com")
                .claim("userId", 10L)
                .issuedAt(Date.from(Instant.now()))
                .expiration(Date.from(Instant.now().plusSeconds(3600)))
                .signWith(signingKey)
                .compact();

        assertThrows(
                IllegalArgumentException.class,
                () -> jwtService.extractRole(token));
    }

    @Test
    void isTokenValidShouldAcceptValidToken() {

        String token = createToken(10L);

        assertTrue(
                jwtService.isTokenValid(
                        token,
                        "student@example.com"));
    }

    @Test
    void isTokenValidShouldRejectWrongUsername() {

        String token = createToken(10L);

        assertFalse(
                jwtService.isTokenValid(
                        token,
                        "another@example.com"));
    }

    @Test
    void isTokenValidShouldRejectNullUsername() {

        String token = createToken(10L);

        assertFalse(
                jwtService.isTokenValid(token, null));
    }

    @Test
    void isTokenValidShouldRejectExpiredToken() {

        String token = Jwts.builder()
                .subject("student@example.com")
                .claim("userId", 10L)
                .claim("role", "STUDENT")
                .issuedAt(Date.from(Instant.now().minusSeconds(7200)))
                .expiration(Date.from(Instant.now().minusSeconds(3600)))
                .signWith(signingKey)
                .compact();

        assertFalse(
                jwtService.isTokenValid(
                        token,
                        "student@example.com"));
    }

    @Test
    void extractUsernameShouldRejectInvalidSignature() {

        String token = createToken(10L);

        String anotherSecret = "DifferentSigningSecretForJwtTesting2026Secure";

        JwtService anotherJwtService = new JwtService(anotherSecret);

        assertThrows(
                Exception.class,
                () -> anotherJwtService.extractUsername(token));
    }

    private String createToken(Number userId) {

        return Jwts.builder()
                .subject("student@example.com")
                .claim("userId", userId)
                .claim("role", "STUDENT")
                .issuedAt(Date.from(Instant.now()))
                .expiration(Date.from(Instant.now().plusSeconds(3600)))
                .signWith(signingKey)
                .compact();
    }

    private String createTokenWithoutUserId() {

        return Jwts.builder()
                .subject("student@example.com")
                .claim("role", "STUDENT")
                .issuedAt(Date.from(Instant.now()))
                .expiration(Date.from(Instant.now().plusSeconds(3600)))
                .signWith(signingKey)
                .compact();
    }
}
