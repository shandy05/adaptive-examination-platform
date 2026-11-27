
package com.examplatform.security;

import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import jakarta.servlet.FilterChain;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class JwtTokenRevocationTest {

    private static final String TEST_SECRET =
            "examsphere-jwt-revocation-test-secret-key-64-characters-long-A1B2C3";

    private static final String EMAIL =
            "revocation.student@example.com";

    private static final Long USER_ID = 42L;

    @Mock
    private UserRepository userRepository;

    @Mock
    private FilterChain filterChain;

    private JwtService jwtService;

    private JwtAuthenticationFilter filter;

    private AppUser user;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();

        jwtService = new JwtService(TEST_SECRET);

        filter = new JwtAuthenticationFilter(
                jwtService,
                userRepository
        );

        user = new AppUser();

        ReflectionTestUtils.setField(
                user,
                "id",
                USER_ID
        );

        user.setFullName("Revocation Test Student");
        user.setEmail(EMAIL);
        user.setPassword("existing-hash");
        user.setRole(Role.STUDENT);
        user.setEnabled(true);
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private Authentication authenticate(
            String token
    ) throws Exception {

        MockHttpServletRequest request =
                new MockHttpServletRequest(
                        "GET",
                        "/api/users/me"
                );

        request.addHeader(
                "Authorization",
                "Bearer " + token
        );

        MockHttpServletResponse response =
                new MockHttpServletResponse();

        filter.doFilter(
                request,
                response,
                filterChain
        );

        verify(filterChain).doFilter(
                request,
                response
        );

        return SecurityContextHolder
                .getContext()
                .getAuthentication();
    }

    private void mockCurrentUser() {
        when(
                userRepository.findByEmailIgnoreCase(EMAIL)
        ).thenReturn(Optional.of(user));
    }

    @Test
    void freshJwtAuthenticatesSuccessfully()
            throws Exception {

        String token = jwtService.generateToken(user);

        mockCurrentUser();

        assertEquals(
                0L,
                jwtService.extractTokenVersion(token)
        );

        assertEquals(
                USER_ID,
                jwtService.extractUserId(token)
        );

        Authentication authentication =
                authenticate(token);

        assertNotNull(authentication);

        assertEquals(
                EMAIL,
                authentication.getName()
        );

        assertTrue(
                authentication.getAuthorities()
                        .stream()
                        .anyMatch(authority ->
                                authority.getAuthority()
                                        .equals("ROLE_STUDENT"))
        );
    }

    @Test
    void oldJwtIsRejectedAfterTokenVersionIncreases()
            throws Exception {

        // JWT is issued at version 0.
        String oldToken =
                jwtService.generateToken(user);

        assertEquals(
                0L,
                jwtService.extractTokenVersion(oldToken)
        );

        // Simulate a successful password change.
        user.incrementTokenVersion();

        assertEquals(
                1L,
                user.getTokenVersion()
        );

        // The JWT is still correctly signed and
        // has not expired, but is now revoked.
        assertTrue(
                jwtService.isTokenValid(
                        oldToken,
                        EMAIL
                )
        );

        mockCurrentUser();

        Authentication authentication =
                authenticate(oldToken);

        assertNull(authentication);
    }

    @Test
    void newJwtIsAcceptedAfterTokenVersionIncreases()
            throws Exception {

        // Simulate a password change.
        user.incrementTokenVersion();

        String newToken =
                jwtService.generateToken(user);

        assertEquals(
                1L,
                jwtService.extractTokenVersion(newToken)
        );

        mockCurrentUser();

        Authentication authentication =
                authenticate(newToken);

        assertNotNull(authentication);

        assertEquals(
                EMAIL,
                authentication.getName()
        );
    }

    @Test
    void legacyJwtWithoutTokenVersionIsRejected()
            throws Exception {

        Instant now = Instant.now();

        // Simulate a JWT issued before the
        // tokenVersion claim was introduced.
        String legacyToken = Jwts.builder()
                .subject(EMAIL)
                .claim("userId", USER_ID)
                .claim("role", "STUDENT")
                .issuedAt(Date.from(now))
                .expiration(
                        Date.from(
                                now.plus(
                                        1,
                                        ChronoUnit.HOURS
                                )
                        )
                )
                .signWith(
                        Keys.hmacShaKeyFor(
                                TEST_SECRET.getBytes(
                                        StandardCharsets.UTF_8
                                )
                        )
                )
                .compact();

        assertTrue(
                jwtService.isTokenValid(
                        legacyToken,
                        EMAIL
                )
        );

        assertThrows(
                IllegalArgumentException.class,
                () -> jwtService.extractTokenVersion(
                        legacyToken
                )
        );

        mockCurrentUser();

        Authentication authentication =
                authenticate(legacyToken);

        assertNull(authentication);
    }
}
