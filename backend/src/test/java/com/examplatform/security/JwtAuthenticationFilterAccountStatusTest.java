
package com.examplatform.security;

import com.examplatform.entity.AppUser;
import com.examplatform.enums.Role;
import com.examplatform.repository.UserRepository;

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

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterAccountStatusTest {

        private static final String EMAIL = "role.student@example.com";

        private static final String TOKEN = "test-jwt-token";

        private static final Long USER_ID = 2L;

        @Mock
        private JwtService jwtService;

        @Mock
        private UserRepository userRepository;

        @Mock
        private FilterChain filterChain;

        private JwtAuthenticationFilter filter;

        private MockHttpServletRequest request;

        private MockHttpServletResponse response;

        private AppUser testUser;

        @BeforeEach
        void setUp() {
                SecurityContextHolder.clearContext();

                filter = new JwtAuthenticationFilter(
                                jwtService,
                                userRepository);

                request = new MockHttpServletRequest(
                                "GET",
                                "/api/users/me");

                request.addHeader(
                                "Authorization",
                                "Bearer " + TOKEN);

                response = new MockHttpServletResponse();

                testUser = new AppUser();

                ReflectionTestUtils.setField(
                                testUser,
                                "id",
                                USER_ID);

                testUser.setFullName("Role Test Student");
                testUser.setEmail(EMAIL);
                testUser.setRole(Role.STUDENT);
                testUser.setEnabled(true);
        }

        @AfterEach
        void tearDown() {
                SecurityContextHolder.clearContext();
        }

        private void mockUserLookup() {
                when(jwtService.extractUsername(TOKEN))
                                .thenReturn(EMAIL);

                when(userRepository.findByEmailIgnoreCase(EMAIL))
                                .thenReturn(Optional.of(testUser));
        }

        private void mockValidToken() {
                when(jwtService.isTokenValid(TOKEN, EMAIL))
                                .thenReturn(true);
        }

        @Test
        void disabledUserCannotAuthenticateWithExistingJwt()
                        throws Exception {

                testUser.setEnabled(false);

                mockUserLookup();

                filter.doFilter(
                                request,
                                response,
                                filterChain);

                assertNull(
                                SecurityContextHolder
                                                .getContext()
                                                .getAuthentication());

                verify(jwtService, never())
                                .isTokenValid(anyString(), anyString());

                verify(jwtService, never())
                                .extractUserId(anyString());

                verify(filterChain).doFilter(
                                request,
                                response);
        }

        @Test
        void roleChangeUsesCurrentDatabaseRole()
                        throws Exception {

                testUser.setRole(Role.TEACHER);

                mockUserLookup();
                mockValidToken();

                when(jwtService.extractUserId(TOKEN))
                                .thenReturn(USER_ID);

                filter.doFilter(
                                request,
                                response,
                                filterChain);

                Authentication authentication = SecurityContextHolder
                                .getContext()
                                .getAuthentication();

                assertNotNull(authentication);

                assertTrue(
                                authentication.getAuthorities()
                                                .stream()
                                                .anyMatch(authority -> authority.getAuthority()
                                                                .equals("ROLE_TEACHER")));

                assertFalse(
                                authentication.getAuthorities()
                                                .stream()
                                                .anyMatch(authority -> authority.getAuthority()
                                                                .equals("ROLE_STUDENT")));

                verify(filterChain).doFilter(
                                request,
                                response);
        }

        @Test
        void deletedUserCannotAuthenticateWithExistingJwt()
                        throws Exception {

                when(jwtService.extractUsername(TOKEN))
                                .thenReturn(EMAIL);

                when(userRepository.findByEmailIgnoreCase(EMAIL))
                                .thenReturn(Optional.empty());

                filter.doFilter(
                                request,
                                response,
                                filterChain);

                assertNull(
                                SecurityContextHolder
                                                .getContext()
                                                .getAuthentication());

                verify(jwtService, never())
                                .isTokenValid(anyString(), anyString());

                verify(jwtService, never())
                                .extractUserId(anyString());

                verify(filterChain).doFilter(
                                request,
                                response);
        }

        @Test
        void mismatchedUserIdCannotAuthenticate()
                        throws Exception {

                // Database user ID is 2.
                // JWT claims user ID 999.
                // Even with the same email, access is denied.
                mockUserLookup();
                mockValidToken();

                when(jwtService.extractUserId(TOKEN))
                                .thenReturn(999L);

                filter.doFilter(
                                request,
                                response,
                                filterChain);

                assertNull(
                                SecurityContextHolder
                                                .getContext()
                                                .getAuthentication());

                verify(jwtService)
                                .extractUserId(TOKEN);

                verify(filterChain).doFilter(
                                request,
                                response);
        }

        @Test
        void invalidUserIdClaimCannotAuthenticate()
                        throws Exception {

                mockUserLookup();
                mockValidToken();

                when(jwtService.extractUserId(TOKEN))
                                .thenThrow(
                                                new IllegalArgumentException(
                                                                "JWT does not contain a valid user ID"));

                filter.doFilter(
                                request,
                                response,
                                filterChain);

                assertNull(
                                SecurityContextHolder
                                                .getContext()
                                                .getAuthentication());

                verify(filterChain).doFilter(
                                request,
                                response);
        }
}
