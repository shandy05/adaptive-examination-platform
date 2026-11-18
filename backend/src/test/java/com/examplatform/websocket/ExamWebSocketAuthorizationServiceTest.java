
package com.examplatform.websocket;

import com.examplatform.repository.ExamAssignmentRepository;
import com.examplatform.repository.ExamRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ExamWebSocketAuthorizationServiceTest {

    @Mock
    private ExamRepository examRepository;

    @Mock
    private ExamAssignmentRepository examAssignmentRepository;

    private ExamWebSocketAuthorizationService authorizationService;

    @BeforeEach
    void setUp() {
        authorizationService = new ExamWebSocketAuthorizationService(
                examRepository,
                examAssignmentRepository);
    }

    @Test
    void shouldAllowAdminToAccessAnyExam() {

        boolean result = authorizationService.canAccessExam(
                1L,
                "ADMIN",
                100L);

        assertTrue(result);

        verifyNoInteractions(
                examRepository,
                examAssignmentRepository);
    }

    @Test
    void shouldAllowTeacherToAccessOwnExam() {

        when(examRepository.existsByIdAndCreatedById(10L, 5L))
                .thenReturn(true);

        boolean result = authorizationService.canAccessExam(
                5L,
                "TEACHER",
                10L);

        assertTrue(result);

        verify(examRepository).existsByIdAndCreatedById(10L, 5L);
    }

    @Test
    void shouldRejectTeacherAccessToAnotherTeachersExam() {

        when(examRepository.existsByIdAndCreatedById(10L, 5L))
                .thenReturn(false);

        boolean result = authorizationService.canAccessExam(
                5L,
                "TEACHER",
                10L);

        assertFalse(result);
    }

    @Test
    void shouldAllowStudentWithActiveExamAssignment() {

        when(examAssignmentRepository
                .existsByExamIdAndStudentIdAndActiveTrue(10L, 20L))
                .thenReturn(true);

        boolean result = authorizationService.canAccessExam(
                20L,
                "STUDENT",
                10L);

        assertTrue(result);
    }

    @Test
    void shouldRejectStudentWithoutActiveExamAssignment() {

        when(examAssignmentRepository
                .existsByExamIdAndStudentIdAndActiveTrue(10L, 20L))
                .thenReturn(false);

        boolean result = authorizationService.canAccessExam(
                20L,
                "STUDENT",
                10L);

        assertFalse(result);
    }

    @Test
    void shouldRejectInvalidRole() {

        boolean result = authorizationService.canAccessExam(
                20L,
                "INVALID_ROLE",
                10L);

        assertFalse(result);

        verifyNoInteractions(
                examRepository,
                examAssignmentRepository);
    }

    @Test
    void shouldRejectNullUserId() {

        boolean result = authorizationService.canAccessExam(
                null,
                "STUDENT",
                10L);

        assertFalse(result);
    }

    @Test
    void shouldRejectNullExamId() {

        boolean result = authorizationService.canAccessExam(
                20L,
                "STUDENT",
                null);

        assertFalse(result);
    }
}
