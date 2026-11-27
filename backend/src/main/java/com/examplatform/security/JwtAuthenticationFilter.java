
package com.examplatform.security;

import com.examplatform.entity.AppUser;
import com.examplatform.repository.UserRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            UserRepository userRepository
    ) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        String authHeader = request.getHeader("Authorization");

        if (
                authHeader == null
                || !authHeader.startsWith("Bearer ")
        ) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7);

        try {
            String email = jwtService.extractUsername(token);

            if (
                    email != null
                    && SecurityContextHolder
                            .getContext()
                            .getAuthentication() == null
            ) {

                AppUser user = userRepository
                        .findByEmailIgnoreCase(email)
                        .orElse(null);

                if (
                        user != null
                        && user.isEnabled()
                        && jwtService.isTokenValid(token, email)
                ) {

                    Long tokenUserId =
                            jwtService.extractUserId(token);

                    long tokenVersion =
                            jwtService.extractTokenVersion(token);

                    boolean userIdMatches =
                            tokenUserId != null
                            && tokenUserId.equals(user.getId());

                    boolean tokenVersionMatches =
                            tokenVersion == user.getTokenVersion();

                    // Authentication succeeds only when:
                    //
                    // 1. The JWT signature and expiry are valid.
                    // 2. The database user exists and is enabled.
                    // 3. The signed user ID matches the database ID.
                    // 4. The JWT token version matches the
                    //    current version stored in PostgreSQL.
                    //
                    // Password changes increment tokenVersion,
                    // invalidating all previously issued JWTs.

                    if (
                            userIdMatches
                            && tokenVersionMatches
                    ) {
                        UsernamePasswordAuthenticationToken authentication =
                                new UsernamePasswordAuthenticationToken(
                                        user.getEmail(),
                                        null,
                                        List.of(
                                                new SimpleGrantedAuthority(
                                                        "ROLE_"
                                                                + user.getRole()
                                                                        .name()
                                                )
                                        )
                                );

                        SecurityContextHolder
                                .getContext()
                                .setAuthentication(authentication);
                    }
                }
            }

        } catch (
                io.jsonwebtoken.JwtException
                | IllegalArgumentException exception
        ) {
            // Reject invalid, expired, or malformed JWTs.
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }
}
