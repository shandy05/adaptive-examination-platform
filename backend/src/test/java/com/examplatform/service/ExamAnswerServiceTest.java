
package com.examplatform.service;

import com.examplatform.dto.attempt.SubmitAnswerRequest;
import com.examplatform.dto.notification.ExamProgressNotification;
import com.examplatform.dto.notification.ExamSubmissionNotification;

import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamAttempt;
import com.examplatform.entity.ExamAttemptQuestion;
import com.examplatform.entity.Question;
import com.examplatform.entity.QuestionOption;

import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.QuestionSelectionMode;

import com.examplatform.event.ExamProgressEvent;
import com.examplatform.event.ExamSubmissionEvent;

import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.repository.UserRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamAnswerServiceTest {

        @Mock
        private ExamAttemptRepository attemptRepository;

        @Mock
        private UserRepository userRepository;

        @Mock
        private ApplicationEventPublisher eventPublisher;

        @InjectMocks
        private ExamAnswerService examAnswerService;

        private AppUser student;
        private ExamAttempt attempt;

        private static final String STUDENT_EMAIL = "student@example.com";

        @BeforeEach
        void setUp() {
                student = mock(AppUser.class);
                attempt = mock(ExamAttempt.class);

                when(student.getId()).thenReturn(10L);
        }

        // ---------------------------------------------------------
        // EXISTING TEST 1: SCORE CALCULATION
        // ---------------------------------------------------------

        @Test
        void shouldCalculateScoreForCorrectAnswersOnly() {

                when(userRepository.findByEmailIgnoreCase(
                                STUDENT_EMAIL))
                                .thenReturn(Optional.of(student));

                when(attemptRepository.findByIdAndStudentIdForUpdate(
                                1L, 10L))
                                .thenReturn(Optional.of(attempt));

                Exam exam = mock(Exam.class);

                when(attempt.getStatus())
                                .thenReturn(
                                                AttemptStatus.IN_PROGRESS,
                                                AttemptStatus.SUBMITTED);

                when(attempt.getDeadlineAt())
                                .thenReturn(
                                                LocalDateTime.now().plusMinutes(30));

                when(attempt.getExam()).thenReturn(exam);

                when(exam.getId()).thenReturn(5L);
                when(exam.getTitle()).thenReturn("Java Assessment");
                when(exam.getTotalMarks()).thenReturn(10.0);

                when(attempt.getId()).thenReturn(1L);
                when(attempt.getStudent()).thenReturn(student);

                when(student.getFullName())
                                .thenReturn("Test Student");

                when(attempt.getStartedAt())
                                .thenReturn(
                                                LocalDateTime.now().minusMinutes(5));

                Question correctQuestion = mock(Question.class);

                QuestionOption correctOption = mock(QuestionOption.class);

                QuestionOption incorrectOption = mock(QuestionOption.class);

                when(correctOption.isCorrect()).thenReturn(true);
                when(incorrectOption.isCorrect()).thenReturn(false);

                when(correctQuestion.getMarks()).thenReturn(5.0);

                ExamAttemptQuestion first = mock(ExamAttemptQuestion.class);

                ExamAttemptQuestion second = mock(ExamAttemptQuestion.class);

                ExamAttemptQuestion third = mock(ExamAttemptQuestion.class);

                when(first.getSelectedOption())
                                .thenReturn(correctOption);

                when(first.getQuestion())
                                .thenReturn(correctQuestion);

                when(second.getSelectedOption())
                                .thenReturn(incorrectOption);

                when(third.getSelectedOption())
                                .thenReturn(null);

                when(attempt.getAllocatedQuestions())
                                .thenReturn(List.of(first, second, third));

                var result = examAnswerService.submitAttempt(
                                1L,
                                STUDENT_EMAIL);

                assertEquals(5.0, result.score());
                assertEquals(10.0, result.totalMarks());
                assertEquals(50.0, result.percentage());

                assertEquals(
                                AttemptStatus.SUBMITTED,
                                result.status());

                verify(attemptRepository)
                                .findByIdAndStudentIdForUpdate(
                                                1L, 10L);

                verify(attempt).setScore(5.0);

                verify(attempt)
                                .setStatus(AttemptStatus.SUBMITTED);

                verify(attempt)
                                .setSubmittedAt(any(LocalDateTime.class));

                verify(attemptRepository).save(attempt);

                ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);

                verify(eventPublisher)
                                .publishEvent(eventCaptor.capture());

                Object publishedEvent = eventCaptor.getValue();

                assertInstanceOf(
                                ExamSubmissionEvent.class,
                                publishedEvent);

                ExamSubmissionEvent submissionEvent = (ExamSubmissionEvent) publishedEvent;

                ExamSubmissionNotification notification = submissionEvent.notification();

                assertEquals(5L, notification.examId());
                assertEquals("Java Assessment", notification.examTitle());
                assertEquals(1L, notification.attemptId());
                assertEquals(10L, notification.studentId());
                assertEquals("Test Student", notification.studentName());
                assertEquals(5.0, notification.score());
                assertNotNull(notification.submittedAt());
                assertEquals(
                                "EXAM_SUBMITTED",
                                notification.eventType());
        }

        // ---------------------------------------------------------
        // EXISTING TEST 2: DUPLICATE SUBMISSION
        // ---------------------------------------------------------

        @Test
        void shouldRejectSubmissionWhenAttemptIsAlreadySubmitted() {

                when(userRepository.findByEmailIgnoreCase(
                                STUDENT_EMAIL))
                                .thenReturn(Optional.of(student));

                when(attemptRepository.findByIdAndStudentIdForUpdate(
                                1L, 10L))
                                .thenReturn(Optional.of(attempt));

                when(attempt.getStatus())
                                .thenReturn(AttemptStatus.SUBMITTED);

                assertThrows(
                                ResponseStatusException.class,
                                () -> examAnswerService.submitAttempt(
                                                1L,
                                                STUDENT_EMAIL));

                verify(attemptRepository)
                                .findByIdAndStudentIdForUpdate(
                                                1L, 10L);

                verify(attemptRepository, never()).save(any());

                verifyNoInteractions(eventPublisher);
        }

        // ---------------------------------------------------------
        // EXISTING TEST 3: STUDENT OWNERSHIP
        // ---------------------------------------------------------

        @Test
        void shouldRejectSubmissionWhenAttemptDoesNotBelongToStudent() {

                when(userRepository.findByEmailIgnoreCase(
                                STUDENT_EMAIL))
                                .thenReturn(Optional.of(student));

                when(attemptRepository.findByIdAndStudentIdForUpdate(
                                1L, 10L))
                                .thenReturn(Optional.empty());

                assertThrows(
                                ResponseStatusException.class,
                                () -> examAnswerService.submitAttempt(
                                                1L,
                                                STUDENT_EMAIL));

                verify(attemptRepository)
                                .findByIdAndStudentIdForUpdate(
                                                1L, 10L);

                verify(attemptRepository, never()).save(any());

                verifyNoInteractions(eventPublisher);
        }

        // ---------------------------------------------------------
        // EXISTING TEST 4: ATTEMPT EXPIRATION
        // ---------------------------------------------------------

        @Test
        void shouldExpireOverdueAttemptUsingDatabaseLock() {

                when(attempt.getId()).thenReturn(1L);
                when(attempt.getStudent()).thenReturn(student);

                when(attemptRepository.findByIdAndStudentIdForUpdate(
                                1L, 10L))
                                .thenReturn(Optional.of(attempt));

                when(attempt.getStatus())
                                .thenReturn(
                                                AttemptStatus.IN_PROGRESS,
                                                AttemptStatus.EXPIRED);

                when(attempt.getDeadlineAt())
                                .thenReturn(
                                                LocalDateTime.now().minusMinutes(1));

                Exam exam = mock(Exam.class);

                when(attempt.getExam()).thenReturn(exam);

                when(exam.getId()).thenReturn(5L);
                when(exam.getTitle()).thenReturn("Java Assessment");
                when(exam.getTotalMarks()).thenReturn(10.0);

                when(attempt.getAllocatedQuestions())
                                .thenReturn(List.of());

                when(attempt.getStartedAt())
                                .thenReturn(
                                                LocalDateTime.now().minusHours(1));

                var result = examAnswerService.expireAttempt(attempt);

                assertNotNull(result);

                assertEquals(
                                AttemptStatus.EXPIRED,
                                result.status());

                assertEquals(0.0, result.score());
                assertEquals(10.0, result.totalMarks());

                verify(attemptRepository)
                                .findByIdAndStudentIdForUpdate(
                                                1L, 10L);

                verify(attempt)
                                .setStatus(AttemptStatus.EXPIRED);

                verify(attemptRepository).save(attempt);

                verifyNoInteractions(eventPublisher);
        }

        // ---------------------------------------------------------
        // NEW TEST 5: FIXED EXAMINATION PROGRESS
        // ---------------------------------------------------------

        @Test
        void shouldPublishProgressForFixedExamination() {

                ExamAttemptQuestion unanswered = mock(ExamAttemptQuestion.class);

                SaveAnswerFixture fixture = prepareValidAnswerSave(
                                QuestionSelectionMode.FIXED,
                                null,
                                List.of(unanswered));

                var result = examAnswerService.saveAnswer(
                                2L,
                                new SubmitAnswerRequest(12L, 54L),
                                STUDENT_EMAIL);

                assertEquals(2L, result.attemptId());
                assertEquals(12L, result.questionId());
                assertEquals(54L, result.selectedOptionId());

                verify(fixture.targetQuestion())
                                .setSelectedOption(fixture.selectedOption());

                ArgumentCaptor<ExamProgressEvent> captor = ArgumentCaptor.forClass(
                                ExamProgressEvent.class);

                verify(eventPublisher)
                                .publishEvent(captor.capture());

                ExamProgressNotification notification = captor.getValue().notification();

                assertEquals(8L, notification.examId());
                assertEquals("Progress Test", notification.examTitle());
                assertEquals(2L, notification.attemptId());
                assertEquals(10L, notification.studentId());
                assertEquals("Test Student", notification.studentName());

                assertEquals(1, notification.answeredQuestions());
                assertEquals(2, notification.totalQuestions());

                assertEquals(
                                50.0,
                                notification.completionPercentage());

                assertEquals(
                                "ANSWER_SAVED",
                                notification.eventType());

                assertNotNull(notification.timestamp());

                verifyNoMoreInteractions(eventPublisher);
        }

        // ---------------------------------------------------------
        // NEW TEST 6: ADAPTIVE EXAMINATION PROGRESS
        // ---------------------------------------------------------

        @Test
        void shouldUseAdaptiveQuestionCountForProgress() {

                ExamAttemptQuestion previouslyAnswered = mock(ExamAttemptQuestion.class);

                ExamAttemptQuestion unanswered = mock(ExamAttemptQuestion.class);

                when(previouslyAnswered.getSelectedOption())
                                .thenReturn(mock(QuestionOption.class));

                prepareValidAnswerSave(
                                QuestionSelectionMode.ADAPTIVE,
                                5,
                                List.of(previouslyAnswered, unanswered));

                examAnswerService.saveAnswer(
                                2L,
                                new SubmitAnswerRequest(12L, 54L),
                                STUDENT_EMAIL);

                ArgumentCaptor<ExamProgressEvent> captor = ArgumentCaptor.forClass(
                                ExamProgressEvent.class);

                verify(eventPublisher)
                                .publishEvent(captor.capture());

                ExamProgressNotification notification = captor.getValue().notification();

                assertEquals(2, notification.answeredQuestions());

                // Adaptive target is 5, not the 3
                // questions currently allocated.
                assertEquals(5, notification.totalQuestions());

                assertEquals(
                                40.0,
                                notification.completionPercentage());

                assertEquals(
                                "ANSWER_SAVED",
                                notification.eventType());
        }

        // ---------------------------------------------------------
        // NEW TEST 7: NO EVENT FOR UNKNOWN QUESTION
        // ---------------------------------------------------------

        @Test
        void shouldNotPublishProgressForUnallocatedQuestion() {

                prepareAttemptForInvalidAnswer();

                when(attempt.getAllocatedQuestions())
                                .thenReturn(List.of());

                assertThrows(
                                ResponseStatusException.class,
                                () -> examAnswerService.saveAnswer(
                                                2L,
                                                new SubmitAnswerRequest(999L, 54L),
                                                STUDENT_EMAIL));

                verifyNoInteractions(eventPublisher);
        }

        // ---------------------------------------------------------
        // NEW TEST 8: NO EVENT FOR INVALID OPTION
        // ---------------------------------------------------------

        @Test
        void shouldNotPublishProgressForInvalidOption() {

                prepareAttemptForInvalidAnswer();

                Question question = mock(Question.class);

                QuestionOption validOption = mock(QuestionOption.class);

                ExamAttemptQuestion allocated = mock(ExamAttemptQuestion.class);

                when(attempt.getAllocatedQuestions())
                                .thenReturn(List.of(allocated));

                when(allocated.getQuestion())
                                .thenReturn(question);

                when(question.getId())
                                .thenReturn(12L);

                when(question.getOptions())
                                .thenReturn(List.of(validOption));

                when(validOption.getId())
                                .thenReturn(54L);

                assertThrows(
                                ResponseStatusException.class,
                                () -> examAnswerService.saveAnswer(
                                                2L,
                                                new SubmitAnswerRequest(12L, 999L),
                                                STUDENT_EMAIL));

                verify(allocated, never())
                                .setSelectedOption(any());

                verifyNoInteractions(eventPublisher);
        }

        // ---------------------------------------------------------
        // NEW TEST 9: NO EVENT AFTER DEADLINE
        // ---------------------------------------------------------

        @Test
        void shouldNotPublishProgressAfterDeadline() {

                when(userRepository.findByEmailIgnoreCase(
                                STUDENT_EMAIL))
                                .thenReturn(Optional.of(student));

                when(attemptRepository.findByIdAndStudentIdForUpdate(
                                2L, 10L))
                                .thenReturn(Optional.of(attempt));

                when(attempt.getStatus())
                                .thenReturn(AttemptStatus.IN_PROGRESS);

                when(attempt.getDeadlineAt())
                                .thenReturn(
                                                LocalDateTime.now().minusMinutes(1));

                assertThrows(
                                ResponseStatusException.class,
                                () -> examAnswerService.saveAnswer(
                                                2L,
                                                new SubmitAnswerRequest(12L, 54L),
                                                STUDENT_EMAIL));

                verifyNoInteractions(eventPublisher);
        }

        // ---------------------------------------------------------
        // NEW TEST 10: NO EVENT FOR SUBMITTED ATTEMPT
        // ---------------------------------------------------------

        @Test
        void shouldNotPublishProgressForSubmittedAttempt() {

                when(userRepository.findByEmailIgnoreCase(
                                STUDENT_EMAIL))
                                .thenReturn(Optional.of(student));

                when(attemptRepository.findByIdAndStudentIdForUpdate(
                                2L, 10L))
                                .thenReturn(Optional.of(attempt));

                when(attempt.getStatus())
                                .thenReturn(AttemptStatus.SUBMITTED);

                assertThrows(
                                ResponseStatusException.class,
                                () -> examAnswerService.saveAnswer(
                                                2L,
                                                new SubmitAnswerRequest(12L, 54L),
                                                STUDENT_EMAIL));

                verifyNoInteractions(eventPublisher);
        }

        // ---------------------------------------------------------
        // TEST HELPERS
        // ---------------------------------------------------------

        private void prepareAttemptForInvalidAnswer() {

                when(userRepository.findByEmailIgnoreCase(
                                STUDENT_EMAIL))
                                .thenReturn(Optional.of(student));

                when(attemptRepository.findByIdAndStudentIdForUpdate(
                                2L, 10L))
                                .thenReturn(Optional.of(attempt));

                when(attempt.getStatus())
                                .thenReturn(AttemptStatus.IN_PROGRESS);

                when(attempt.getDeadlineAt())
                                .thenReturn(
                                                LocalDateTime.now().plusMinutes(30));
        }

        private SaveAnswerFixture prepareValidAnswerSave(
                        QuestionSelectionMode mode,
                        Integer adaptiveQuestionCount,
                        List<ExamAttemptQuestion> additionalQuestions) {

                prepareAttemptForInvalidAnswer();

                Exam exam = mock(Exam.class);

                Question question = mock(Question.class);

                QuestionOption selectedOption = mock(QuestionOption.class);

                ExamAttemptQuestion targetQuestion = mock(ExamAttemptQuestion.class);

                when(attempt.getId()).thenReturn(2L);

                when(attempt.getExam()).thenReturn(exam);

                when(attempt.getStudent()).thenReturn(student);

                when(student.getFullName())
                                .thenReturn("Test Student");

                when(exam.getId()).thenReturn(8L);

                when(exam.getTitle())
                                .thenReturn("Progress Test");

                when(exam.getSelectionMode())
                                .thenReturn(mode);

                if (mode == QuestionSelectionMode.ADAPTIVE
                                && adaptiveQuestionCount != null) {

                        when(exam.getAdaptiveQuestionCount())
                                        .thenReturn(adaptiveQuestionCount);
                }

                when(targetQuestion.getQuestion())
                                .thenReturn(question);

                when(question.getId()).thenReturn(12L);

                when(question.getOptions())
                                .thenReturn(List.of(selectedOption));

                when(selectedOption.getId())
                                .thenReturn(54L);

                // Simulate the mutable selected-answer state.
                // Mockito mocks do not automatically update
                // getters when setters are called.
                AtomicReference<QuestionOption> savedOption = new AtomicReference<>();

                doAnswer(invocation -> {
                        QuestionOption option = invocation.getArgument(0);
                        savedOption.set(option);
                        return null;
                }).when(targetQuestion)
                                .setSelectedOption(any(QuestionOption.class));

                when(targetQuestion.getSelectedOption())
                                .thenAnswer(invocation -> savedOption.get());

                List<ExamAttemptQuestion> allocatedQuestions = new ArrayList<>();

                allocatedQuestions.add(targetQuestion);
                allocatedQuestions.addAll(additionalQuestions);

                when(attempt.getAllocatedQuestions())
                                .thenReturn(allocatedQuestions);

                return new SaveAnswerFixture(
                                targetQuestion,
                                selectedOption);
        }

        private record SaveAnswerFixture(
                        ExamAttemptQuestion targetQuestion,
                        QuestionOption selectedOption) {
        }
}
