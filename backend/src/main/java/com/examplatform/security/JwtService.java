
package com.examplatform.security;

import com.examplatform.entity.AppUser;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import javax.crypto.SecretKey;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private final SecretKey secretKey;

    public JwtService(
            @Value("${app.jwt.secret}") String secret
    ) {
        this.secretKey = Keys.hmacShaKeyFor(
                secret.getBytes(StandardCharsets.UTF_8)
        );
    }

    public String generateToken(AppUser user) {

        Instant now = Instant.now();

        return Jwts.builder()
                .subject(user.getEmail())
                .claim("userId", user.getId())
                .claim("role", user.getRole().name())
                .claim(
                        "tokenVersion",
                        user.getTokenVersion()
                )
                .issuedAt(Date.from(now))
                .expiration(
                        Date.from(
                                now.plus(
                                        24,
                                        ChronoUnit.HOURS
                                )
                        )
                )
                .signWith(secretKey)
                .compact();
    }

    public String extractUsername(String token) {
        return extractAllClaims(token).getSubject();
    }

    public Long extractUserId(String token) {

        Object userId = extractAllClaims(token).get("userId");

        long parsedUserId = extractExactLong(
                userId,
                "JWT does not contain a valid user ID"
        );

        if (parsedUserId <= 0) {
            throw new IllegalArgumentException(
                    "JWT user ID must be greater than zero"
            );
        }

        return parsedUserId;
    }

    public String extractRole(String token) {

        String role = extractAllClaims(token)
                .get("role", String.class);

        if (role == null || role.isBlank()) {
            throw new IllegalArgumentException(
                    "JWT does not contain a valid role"
            );
        }

        return role;
    }

    public long extractTokenVersion(String token) {

        Object value = extractAllClaims(token)
                .get("tokenVersion");

        long version = extractExactLong(
                value,
                "JWT does not contain a valid token version"
        );

        if (version < 0) {
            throw new IllegalArgumentException(
                    "JWT token version cannot be negative"
            );
        }

        return version;
    }

    public Instant extractExpiration(String token) {

        Date expiration = extractAllClaims(token)
                .getExpiration();

        if (expiration == null) {
            throw new IllegalArgumentException(
                    "JWT does not contain an expiration timestamp"
            );
        }

        return expiration.toInstant();
    }

    public boolean isTokenValid(
            String token,
            String username
    ) {
        try {
            Claims claims = extractAllClaims(token);

            return username != null
                    && username.equals(claims.getSubject())
                    && claims.getExpiration() != null
                    && claims.getExpiration().after(new Date());

        } catch (
                JwtException
                | IllegalArgumentException exception
        ) {
            return false;
        }
    }

    private long extractExactLong(
            Object value,
            String errorMessage
    ) {
        if (!(value instanceof Number number)) {
            throw new IllegalArgumentException(errorMessage);
        }

        try {
            if (number instanceof BigDecimal decimal) {
                return decimal.longValueExact();
            }

            if (number instanceof BigInteger integer) {
                return integer.longValueExact();
            }

            if (
                    number instanceof Double
                    || number instanceof Float
            ) {
                double numericValue = number.doubleValue();

                if (
                        !Double.isFinite(numericValue)
                        || numericValue != Math.rint(numericValue)
                        || numericValue > Long.MAX_VALUE
                        || numericValue < Long.MIN_VALUE
                ) {
                    throw new IllegalArgumentException(
                            errorMessage
                    );
                }

                return (long) numericValue;
            }

            return number.longValue();

        } catch (ArithmeticException exception) {
            throw new IllegalArgumentException(
                    errorMessage,
                    exception
            );
        }
    }

    private Claims extractAllClaims(String token) {

        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
