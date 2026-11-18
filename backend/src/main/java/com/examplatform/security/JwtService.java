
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
            @Value("${app.jwt.secret}") String secret) {

        this.secretKey = Keys.hmacShaKeyFor(
                secret.getBytes(StandardCharsets.UTF_8));
    }

    public String generateToken(AppUser user) {

        Instant now = Instant.now();

        return Jwts.builder()
                .subject(user.getEmail())
                .claim("userId", user.getId())
                .claim("role", user.getRole().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(24, ChronoUnit.HOURS)))
                .signWith(secretKey)
                .compact();
    }

    public String extractUsername(String token) {
        return extractAllClaims(token).getSubject();
    }

    public Long extractUserId(String token) {

        Object userId = extractAllClaims(token).get("userId");

        if (!(userId instanceof Number number)) {
            throw new IllegalArgumentException(
                    "JWT does not contain a valid user ID");
        }

        try {
            long parsedUserId;

            if (number instanceof BigDecimal decimal) {
                parsedUserId = decimal.longValueExact();
            } else if (number instanceof BigInteger integer) {
                parsedUserId = integer.longValueExact();
            } else if (number instanceof Double
                    || number instanceof Float) {

                double value = number.doubleValue();

                if (!Double.isFinite(value)
                        || value != Math.rint(value)
                        || value > Long.MAX_VALUE
                        || value < Long.MIN_VALUE) {
                    throw new IllegalArgumentException(
                            "JWT does not contain a valid user ID");
                }

                parsedUserId = (long) value;

            } else {
                parsedUserId = number.longValue();
            }

            if (parsedUserId <= 0) {
                throw new IllegalArgumentException(
                        "JWT user ID must be greater than zero");
            }

            return parsedUserId;

        } catch (ArithmeticException exception) {
            throw new IllegalArgumentException(
                    "JWT does not contain a valid user ID",
                    exception);
        }
    }

    public String extractRole(String token) {

        String role = extractAllClaims(token).get("role", String.class);

        if (role == null || role.isBlank()) {
            throw new IllegalArgumentException(
                    "JWT does not contain a valid role");
        }

        return role;
    }

    public boolean isTokenValid(String token, String username) {

        try {
            Claims claims = extractAllClaims(token);

            return username != null
                    && username.equals(claims.getSubject())
                    && claims.getExpiration() != null
                    && claims.getExpiration().after(new Date());

        } catch (JwtException | IllegalArgumentException exception) {
            return false;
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
