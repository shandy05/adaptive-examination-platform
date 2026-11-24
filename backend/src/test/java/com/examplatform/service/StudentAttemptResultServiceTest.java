
package com.examplatform.service;

import com.examplatform.dto.attempt.AttemptResultResponse;
import com.examplatform.dto.attempt.StudentAttemptSummaryResponse;

import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamAttempt;
import com.examplatform.entity.ExamAttemptQuestion;
import com.examplatform.entity.Question;
import com.examplatform.entity.QuestionOption;

import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.enums.Role;

import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.repository.UserRepository;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StudentAttemptResultServiceTest {

    private static final String STUDENT_EMAIL = "student@example.com";

    private static final Long STUDENT_ID = 10L;

    @Mock
    private ExamAttemptService examAttemptService;

    @Mock
    private ExamAttemptRepository attemptRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private StudentAttemptResultService service;

    // TEST 1: Resumable attempt with saved answers.

    @Test
    void shouldReturnResumableAttemptWithSavedAnswerProgress() {

        mockAuthenticatedStudent();

        ExamAttempt attempt = mock(ExamAttempt.class);
        Exam exam = mock(Exam.class);

        ExamAttemptQuestion answered = mock(ExamAttemptQuestion.class);

        ExamAttemptQuestion unanswered = mock(ExamAttemptQuestion.class);

        QuestionOption selectedOption = mock(QuestionOption.class);

        LocalDateTime startedAt = LocalDateTime.now().minusMinutes(5);

        LocalDateTime deadlineAt = LocalDateTime.now().plusMinutes(20);

        when(attemptRepository.findByStudentId(STUDENT_ID))
                .thenReturn(List.of(attempt));

        when(attempt.getId()).thenReturn(6L);
        when(attempt.getExam()).thenReturn(exam);

        when(exam.getId()).thenReturn(12L);
        when(exam.getTitle()).thenReturn("Resume Test");

        when(exam.getSelectionMode())
                .thenReturn(QuestionSelectionMode.FIXED);

        when(attempt.getStatus())
                .thenReturn(AttemptStatus.IN_PROGRESS);

        when(attempt.getStartedAt()).thenReturn(startedAt);
        when(attempt.getDeadlineAt()).thenReturn(deadlineAt);

        when(attempt.getAllocatedQuestions())
                .thenReturn(List.of(answered, unanswered));

        when(answered.getSelectedOption())
                .thenReturn(selectedOption);

        List<StudentAttemptSummaryResponse> results = service.getMyAttempts(STUDENT_EMAIL);

        assertEquals(1, results.size());

        StudentAttemptSummaryResponse result = results.get(0);

        assertEquals(6L, result.attemptId());
        assertEquals(12L, result.examId());

        assertEquals(
                AttemptStatus.IN_PROGRESS,
                result.status());

        assertEquals(2, result.questionsLoaded());
        assertEquals(1L, result.answersSaved());

        assertTrue(result.resumable());
        assertEquals(deadlineAt, result.deadlineAt());
    }

    // TEST 2: An overdue attempt is not resumable.

    @Test
    void shouldNotResumeAttemptAfterDeadline() {

        mockAuthenticatedStudent();

        ExamAttempt attempt = mock(ExamAttempt.class);
        Exam exam = mock(Exam.class);

        LocalDateTime startedAt = LocalDateTime.now().minusMinutes(10);

        LocalDateTime deadlineAt = LocalDateTime.now().minusMinutes(1);

        when(attemptRepository.findByStudentId(STUDENT_ID))
                .thenReturn(List.of(attempt));

        when(attempt.getId()).thenReturn(7L);
        when(attempt.getExam()).thenReturn(exam);

        when(exam.getId()).thenReturn(13L);
        when(exam.getTitle()).thenReturn("Expiration Test");

        when(exam.getSelectionMode())
                .thenReturn(QuestionSelectionMode.FIXED);

        when(attempt.getStatus())
                .thenReturn(AttemptStatus.IN_PROGRESS);

        when(attempt.getStartedAt()).thenReturn(startedAt);
        when(attempt.getDeadlineAt()).thenReturn(deadlineAt);

        when(attempt.getAllocatedQuestions())
                .thenReturn(List.of());

        List<StudentAttemptSummaryResponse> results = service.getMyAttempts(STUDENT_EMAIL);

        assertEquals(1, results.size());

        StudentAttemptSummaryResponse result = results.get(0);

        assertEquals(
                AttemptStatus.IN_PROGRESS,
                result.status());

        assertFalse(result.resumable());

        assertEquals(0, result.questionsLoaded());
        assertEquals(0L, result.answersSaved());
    }

    // TEST 3: An expired attempt cannot resume.

    @Test
    void shouldNeverResumeAlreadyExpiredAttempt() {

        mockAuthenticatedStudent();

        ExamAttempt attempt = mock(ExamAttempt.class);
        Exam exam = mock(Exam.class);

        when(attemptRepository.findByStudentId(STUDENT_ID))
                .thenReturn(List.of(attempt));

        when(attempt.getId()).thenReturn(7L);
        when(attempt.getExam()).thenReturn(exam);

        when(exam.getId()).thenReturn(13L);
        when(exam.getTitle()).thenReturn("Expiration Test");

        when(exam.getSelectionMode())
                .thenReturn(QuestionSelectionMode.FIXED);

        when(attempt.getStatus())
                .thenReturn(AttemptStatus.EXPIRED);

        when(attempt.getStartedAt())
                .thenReturn(LocalDateTime.now().minusHours(1));

        when(attempt.getAllocatedQuestions())
                .thenReturn(List.of());

        List<StudentAttemptSummaryResponse> results = service.getMyAttempts(STUDENT_EMAIL);

        assertEquals(1, results.size());

        assertEquals(
                AttemptStatus.EXPIRED,
                results.get(0).status());

        assertFalse(results.get(0).resumable());
    }

    // TEST 4: Only completed results, newest first.

    @Test
    void shouldReturnOnlyCompletedResultsNewestFirst() {

        mockAuthenticatedStudent();

        LocalDateTime now = LocalDateTime.now();

        ExamAttempt olderExpired = mockFixedAttempt(
                7L,
                13L,
                AttemptStatus.EXPIRED,
                now.minusHours(3),
                null,
                0.0,
                9.0);

        ExamAttempt newerSubmitted = mockFixedAttempt(
                6L,
                12L,
                AttemptStatus.SUBMITTED,
                now.minusHours(2),
                now.minusHours(1),
                6.0,
                9.0);

        ExamAttempt inProgress = mock(ExamAttempt.class);

        when(inProgress.getStatus())
                .thenReturn(AttemptStatus.IN_PROGRESS);

        when(attemptRepository.findByStudentId(STUDENT_ID))
                .thenReturn(List.of(
                        olderExpired,
                        inProgress,
                        newerSubmitted));

        List<AttemptResultResponse> results = service.getMyResults(STUDENT_EMAIL);

        assertEquals(2, results.size());

        assertEquals(6L, results.get(0).attemptId());
        assertEquals(7L, results.get(1).attemptId());

        assertEquals(
                AttemptStatus.SUBMITTED,
                results.get(0).status());

        assertEquals(
                AttemptStatus.EXPIRED,
                results.get(1).status());

        assertEquals(
                6.0,
                results.get(0).score(),
                0.001);

        assertEquals(
                9.0,
                results.get(0).totalMarks(),
                0.001);

        assertEquals(
                66.66666666666666,
                results.get(0).percentage(),
                0.001);

        assertEquals(
                0.0,
                results.get(1).percentage(),
                0.001);
    }

    // TEST 5: In-progress results are unavailable.

    @Test
    void shouldRejectResultForInProgressAttempt() {

        ExamAttempt attempt = mock(ExamAttempt.class);

        when(examAttemptService.getAttempt(
                6L,
                STUDENT_EMAIL))
                .thenReturn(attempt);

        when(attempt.getStatus())
                .thenReturn(AttemptStatus.IN_PROGRESS);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.getResult(
                        6L,
                        STUDENT_EMAIL));

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode());

        verify(examAttemptService).getAttempt(
                6L,
                STUDENT_EMAIL);
    }

    // TEST 6: Non-students cannot list student attempts.

    @Test
    void shouldRejectAttemptListingForNonStudent() {

        AppUser teacher = mock(AppUser.class);

        when(userRepository.findByEmailIgnoreCase(
                STUDENT_EMAIL))
                .thenReturn(Optional.of(teacher));

        when(teacher.getRole()).thenReturn(Role.TEACHER);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.getMyAttempts(
                        STUDENT_EMAIL));

        assertEquals(
                HttpStatus.FORBIDDEN,
                exception.getStatusCode());

        verify(attemptRepository, never())
                .findByStudentId(anyLong());
    }

    // TEST 7 (NEW):
    // ADAPTIVE total marks must be calculated from
    // the questions allocated to the attempt.

    @Test
    void shouldCalculateAdaptiveTotalMarksFromAllocatedQuestions() {

        ExamAttempt attempt = mock(ExamAttempt.class);
        Exam exam = mock(Exam.class);

        ExamAttemptQuestion firstAllocatedQuestion = mock(ExamAttemptQuestion.class);

        ExamAttemptQuestion secondAllocatedQuestion = mock(ExamAttemptQuestion.class);

        Question firstQuestion = mock(Question.class);
        Question secondQuestion = mock(Question.class);

        LocalDateTime startedAt = LocalDateTime.now().minusMinutes(20);

        LocalDateTime submittedAt = LocalDateTime.now().minusMinutes(5);

        when(examAttemptService.getAttempt(
                8L,
                STUDENT_EMAIL))
                .thenReturn(attempt);

        when(attempt.getId()).thenReturn(8L);
        when(attempt.getExam()).thenReturn(exam);

        when(attempt.getStatus())
                .thenReturn(AttemptStatus.SUBMITTED);

        when(attempt.getStartedAt())
                .thenReturn(startedAt);

        when(attempt.getSubmittedAt())
                .thenReturn(submittedAt);

        when(attempt.getScore()).thenReturn(6.0);

        when(exam.getId()).thenReturn(14L);

        when(exam.getTitle())
                .thenReturn("Adaptive Scoring Test");

        when(exam.getSelectionMode())
                .thenReturn(QuestionSelectionMode.ADAPTIVE);

        when(attempt.getAllocatedQuestions())
                .thenReturn(List.of(
                        firstAllocatedQuestion,
                        secondAllocatedQuestion));

        when(firstAllocatedQuestion.getQuestion())
                .thenReturn(firstQuestion);

        when(secondAllocatedQuestion.getQuestion())
                .thenReturn(secondQuestion);

        when(firstQuestion.getMarks()).thenReturn(3.0);
        when(secondQuestion.getMarks()).thenReturn(5.0);

        AttemptResultResponse result = service.getResult(8L, STUDENT_EMAIL);

        assertEquals(8L, result.attemptId());
        assertEquals(14L, result.examId());

        assertEquals(
                AttemptStatus.SUBMITTED,
                result.status());

        // 3 + 5 = 8 marks from allocated questions.
        assertEquals(
                8.0,
                result.totalMarks(),
                0.001);

        assertEquals(
                6.0,
                result.score(),
                0.001);

        // 6 / 8 * 100 = 75%.
        assertEquals(
                75.0,
                result.percentage(),
                0.001);

        assertEquals(submittedAt, result.submittedAt());

        // ADAPTIVE scoring must not use
        // the exam's configured total marks.
        verify(exam, never()).getTotalMarks();

        verify(examAttemptService).getAttempt(
                8L,
                STUDENT_EMAIL);
    }

    // TEST 8 (NEW):
    // An ownership/authorization failure from
    // ExamAttemptService must not be bypassed.

    @Test
    void shouldPropagateAccessDeniedForAnotherStudentsAttempt() {

        when(examAttemptService.getAttempt(
                99L,
                STUDENT_EMAIL))
                .thenThrow(new AccessDeniedException(
                        "Attempt belongs to another student"));

        AccessDeniedException exception = assertThrows(
                AccessDeniedException.class,
                () -> service.getResult(
                        99L,
                        STUDENT_EMAIL));

        assertEquals(
                "Attempt belongs to another student",
                exception.getMessage());

        verify(examAttemptService).getAttempt(
                99L,
                STUDENT_EMAIL);

        verifyNoInteractions(
                attemptRepository,
                userRepository);
    }

    // Helper: Authenticated student.

    private void mockAuthenticatedStudent() {

        AppUser student = mock(AppUser.class);

        when(userRepository.findByEmailIgnoreCase(
                STUDENT_EMAIL))
                .thenReturn(Optional.of(student));

        when(student.getRole()).thenReturn(Role.STUDENT);
        when(student.getId()).thenReturn(STUDENT_ID);
    }

    // Helper: FIXED examination attempt.

    private ExamAttempt mockFixedAttempt(
            Long attemptId,
            Long examId,
            AttemptStatus status,
            LocalDateTime startedAt,
            LocalDateTime submittedAt,
            double score,
            double totalMarks) {

        ExamAttempt attempt = mock(ExamAttempt.class);
        Exam exam = mock(Exam.class);

        when(attempt.getId()).thenReturn(attemptId);
        when(attempt.getExam()).thenReturn(exam);
        when(attempt.getStatus()).thenReturn(status);

        when(attempt.getStartedAt())
                .thenReturn(startedAt);

        if (submittedAt != null) {
            when(attempt.getSubmittedAt())
                    .thenReturn(submittedAt);
        }

        when(attempt.getScore()).thenReturn(score);

        when(exam.getId()).thenReturn(examId);

        when(exam.getTitle())
                .thenReturn("Test Exam " + examId);

        when(exam.getSelectionMode())
                .thenReturn(QuestionSelectionMode.FIXED);

        when(exam.getTotalMarks())
                .thenReturn(totalMarks);

        return attempt;
    }
}
