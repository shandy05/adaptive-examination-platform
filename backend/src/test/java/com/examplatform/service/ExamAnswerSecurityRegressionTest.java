
package com.examplatform.service;

import com.examplatform.dto.attempt.AttemptResultResponse;
import com.examplatform.dto.attempt.SubmitAnswerRequest;

import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamAttempt;

import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.QuestionSelectionMode;

import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.repository.UserRepository;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamAnswerSecurityRegressionTest {

    private static final String STUDENT_EMAIL = "student@example.com";

    private static final String OTHER_STUDENT_EMAIL = "other.student@example.com";

    @Mock
    private ExamAttemptRepository attemptRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private ExamAnswerService examAnswerService;

    // =====================================================
    // TEST 1
    // Student B cannot save an answer to Student A's attempt.
    // =====================================================

    @Test
    void shouldRejectAnswerSavingForAnotherStudentsAttempt() {

        AppUser otherStudent = mock(AppUser.class);

        when(userRepository.findByEmailIgnoreCase(
                OTHER_STUDENT_EMAIL)).thenReturn(Optional.of(otherStudent));

        when(otherStudent.getId()).thenReturn(11L);

        // Attempt #7 belongs to Student #10.
        // Student #11 must not retrieve it.
        when(attemptRepository.findByIdAndStudentIdForUpdate(
                7L,
                11L)).thenReturn(Optional.empty());

        SubmitAnswerRequest request = new SubmitAnswerRequest(
                12L,
                54L);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> examAnswerService.saveAnswer(
                        7L,
                        request,
                        OTHER_STUDENT_EMAIL));

        assertEquals(
                HttpStatus.NOT_FOUND,
                exception.getStatusCode());

        assertEquals(
                "Examination attempt not found",
                exception.getReason());

        verify(attemptRepository).findByIdAndStudentIdForUpdate(
                7L,
                11L);

        verify(attemptRepository, never())
                .save(any(ExamAttempt.class));

        verifyNoInteractions(eventPublisher);
    }

    // =====================================================
    // TEST 2
    // An expired attempt must reject answer-saving requests.
    // =====================================================

    @Test
    void shouldRejectAnswerSavingForExpiredAttempt() {

        AppUser student = mock(AppUser.class);
        ExamAttempt attempt = mock(ExamAttempt.class);

        when(userRepository.findByEmailIgnoreCase(
                STUDENT_EMAIL)).thenReturn(Optional.of(student));

        when(student.getId()).thenReturn(10L);

        when(attemptRepository.findByIdAndStudentIdForUpdate(
                7L,
                10L)).thenReturn(Optional.of(attempt));

        when(attempt.getStatus())
                .thenReturn(AttemptStatus.EXPIRED);

        SubmitAnswerRequest request = new SubmitAnswerRequest(
                12L,
                54L);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> examAnswerService.saveAnswer(
                        7L,
                        request,
                        STUDENT_EMAIL));

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode());

        assertEquals(
                "This examination attempt is no longer active",
                exception.getReason());

        verify(attempt, never())
                .getAllocatedQuestions();

        verify(attemptRepository, never())
                .save(any(ExamAttempt.class));

        verifyNoInteractions(eventPublisher);
    }

    // =====================================================
    // TEST 3
    // An expired attempt must reject resubmission requests.
    // =====================================================

    @Test
    void shouldRejectSubmissionForExpiredAttempt() {

        AppUser student = mock(AppUser.class);
        ExamAttempt attempt = mock(ExamAttempt.class);

        when(userRepository.findByEmailIgnoreCase(
                STUDENT_EMAIL)).thenReturn(Optional.of(student));

        when(student.getId()).thenReturn(10L);

        when(attemptRepository.findByIdAndStudentIdForUpdate(
                7L,
                10L)).thenReturn(Optional.of(attempt));

        when(attempt.getStatus())
                .thenReturn(AttemptStatus.EXPIRED);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> examAnswerService.submitAttempt(
                        7L,
                        STUDENT_EMAIL));

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode());

        assertEquals(
                "This examination attempt has already been submitted or expired",
                exception.getReason());

        verify(attempt, never())
                .setScore(anyDouble());

        verify(attempt, never())
                .setStatus(any(AttemptStatus.class));

        verify(attemptRepository, never())
                .save(any(ExamAttempt.class));

        verifyNoInteractions(eventPublisher);
    }

    // =====================================================
    // TEST 4
    // A submission after the deadline must be recorded
    // as EXPIRED, never SUBMITTED.
    // =====================================================

    @Test
    void shouldExpireAttemptWhenSubmissionArrivesAfterDeadline() {

        AppUser student = mock(AppUser.class);
        ExamAttempt attempt = mock(ExamAttempt.class);
        Exam exam = mock(Exam.class);

        LocalDateTime now = LocalDateTime.now();

        when(userRepository.findByEmailIgnoreCase(
                STUDENT_EMAIL)).thenReturn(Optional.of(student));

        when(student.getId()).thenReturn(10L);

        when(attemptRepository.findByIdAndStudentIdForUpdate(
                7L,
                10L)).thenReturn(Optional.of(attempt));

        // First status check occurs before evaluation.
        // Second status check occurs after setStatus().
        when(attempt.getStatus()).thenReturn(
                AttemptStatus.IN_PROGRESS,
                AttemptStatus.EXPIRED);

        when(attempt.getDeadlineAt())
                .thenReturn(now.minusMinutes(1));

        when(attempt.getId()).thenReturn(7L);

        when(attempt.getStartedAt())
                .thenReturn(now.minusMinutes(2));

        when(attempt.getExam()).thenReturn(exam);

        when(attempt.getAllocatedQuestions())
                .thenReturn(List.of());

        when(exam.getId()).thenReturn(13L);

        when(exam.getTitle())
                .thenReturn("Expiration Security Test");

        when(exam.getSelectionMode())
                .thenReturn(QuestionSelectionMode.FIXED);

        when(exam.getTotalMarks())
                .thenReturn(9.0);

        AttemptResultResponse result = examAnswerService.submitAttempt(
                7L,
                STUDENT_EMAIL);

        assertNotNull(result);

        assertEquals(
                7L,
                result.attemptId());

        assertEquals(
                13L,
                result.examId());

        assertEquals(
                AttemptStatus.EXPIRED,
                result.status());

        assertEquals(
                0.0,
                result.score(),
                0.001);

        assertEquals(
                9.0,
                result.totalMarks(),
                0.001);

        assertEquals(
                0.0,
                result.percentage(),
                0.001);

        verify(attempt).setScore(0.0);

        verify(attempt).setStatus(
                AttemptStatus.EXPIRED);

        verify(attempt)
                .setSubmittedAt(any(LocalDateTime.class));

        verify(attemptRepository)
                .save(attempt);

        // Expiration must not publish a successful
        // examination submission event.
        verifyNoInteractions(eventPublisher);
    }
}
