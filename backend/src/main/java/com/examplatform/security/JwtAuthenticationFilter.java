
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
            UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        final String authHeader = request.getHeader("Authorization");

        if (authHeader == null
                || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7);

        try {
            String email = jwtService.extractUsername(token);

            if (email != null
                    && SecurityContextHolder
                            .getContext()
                            .getAuthentication() == null) {
                AppUser user = userRepository
                        .findByEmailIgnoreCase(email)
                        .orElse(null);

                if (user != null
                        && user.isEnabled()
                        && jwtService.isTokenValid(token, email)) {
                    // The signed JWT user ID must match
                    // the actual database account ID.
                    //
                    // This prevents an old token from
                    // authenticating a different account
                    // if its email address is reassigned.
                    Long tokenUserId = jwtService.extractUserId(token);

                    if (tokenUserId != null
                            && tokenUserId.equals(user.getId())) {
                        // Always use the current database
                        // role, not the role stored in JWT.
                        //
                        // Role changes take effect on
                        // subsequent API requests.
                        UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                                user.getEmail(),
                                null,
                                List.of(
                                        new SimpleGrantedAuthority(
                                                "ROLE_"
                                                        + user.getRole()
                                                                .name())));

                        SecurityContextHolder
                                .getContext()
                                .setAuthentication(authentication);
                    }
                }
            }

        } catch (
                io.jsonwebtoken.JwtException
                | IllegalArgumentException exception) {
            // Invalid tokens must never establish
            // authenticated security context.
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }
}
