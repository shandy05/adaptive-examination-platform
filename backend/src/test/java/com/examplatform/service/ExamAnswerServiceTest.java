
package com.examplatform.service;

import com.examplatform.dto.notification.ExamSubmissionNotification;
import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamAttempt;
import com.examplatform.entity.ExamAttemptQuestion;
import com.examplatform.entity.Question;
import com.examplatform.entity.QuestionOption;
import com.examplatform.enums.AttemptStatus;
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
import java.util.List;
import java.util.Optional;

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

        @BeforeEach
        void setUp() {

                student = mock(AppUser.class);
                attempt = mock(ExamAttempt.class);

                when(student.getId()).thenReturn(10L);
        }

        @Test
        void shouldCalculateScoreForCorrectAnswersOnly() {

                when(userRepository.findByEmailIgnoreCase(
                                "student@example.com"))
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
                                .thenReturn(LocalDateTime.now().plusMinutes(30));

                when(attempt.getExam()).thenReturn(exam);

                when(exam.getId()).thenReturn(5L);
                when(exam.getTitle()).thenReturn("Java Assessment");
                when(exam.getTotalMarks()).thenReturn(10.0);

                when(attempt.getId()).thenReturn(1L);
                when(attempt.getStudent()).thenReturn(student);

                when(student.getFullName()).thenReturn("Test Student");

                when(attempt.getStartedAt())
                                .thenReturn(LocalDateTime.now().minusMinutes(5));

                Question correctQuestion = mock(Question.class);

                QuestionOption correctOption = mock(QuestionOption.class);
                QuestionOption incorrectOption = mock(QuestionOption.class);

                when(correctOption.isCorrect()).thenReturn(true);
                when(incorrectOption.isCorrect()).thenReturn(false);

                when(correctQuestion.getMarks()).thenReturn(5.0);

                ExamAttemptQuestion first = mock(ExamAttemptQuestion.class);
                ExamAttemptQuestion second = mock(ExamAttemptQuestion.class);
                ExamAttemptQuestion third = mock(ExamAttemptQuestion.class);

                when(first.getSelectedOption()).thenReturn(correctOption);
                when(first.getQuestion()).thenReturn(correctQuestion);

                when(second.getSelectedOption()).thenReturn(incorrectOption);
                when(third.getSelectedOption()).thenReturn(null);

                when(attempt.getAllocatedQuestions())
                                .thenReturn(List.of(first, second, third));

                var result = examAnswerService.submitAttempt(
                                1L,
                                "student@example.com");

                assertEquals(5.0, result.score());
                assertEquals(10.0, result.totalMarks());
                assertEquals(50.0, result.percentage());
                assertEquals(AttemptStatus.SUBMITTED, result.status());

                verify(attemptRepository).findByIdAndStudentIdForUpdate(
                                1L, 10L);

                verify(attempt).setScore(5.0);
                verify(attempt).setStatus(AttemptStatus.SUBMITTED);
                verify(attempt).setSubmittedAt(any(LocalDateTime.class));

                verify(attemptRepository).save(attempt);

                ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);

                verify(eventPublisher).publishEvent(eventCaptor.capture());

                Object publishedEvent = eventCaptor.getValue();

                assertInstanceOf(ExamSubmissionEvent.class, publishedEvent);

                ExamSubmissionEvent submissionEvent = (ExamSubmissionEvent) publishedEvent;

                ExamSubmissionNotification notification = submissionEvent.notification();

                assertEquals(5L, notification.examId());
                assertEquals("Java Assessment", notification.examTitle());
                assertEquals(1L, notification.attemptId());
                assertEquals(10L, notification.studentId());
                assertEquals("Test Student", notification.studentName());
                assertEquals(5.0, notification.score());
                assertNotNull(notification.submittedAt());
                assertEquals("EXAM_SUBMITTED", notification.eventType());
        }

        @Test
        void shouldRejectSubmissionWhenAttemptIsAlreadySubmitted() {

                when(userRepository.findByEmailIgnoreCase(
                                "student@example.com"))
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
                                                "student@example.com"));

                verify(attemptRepository).findByIdAndStudentIdForUpdate(
                                1L, 10L);

                verify(attemptRepository, never()).save(any());

                verifyNoInteractions(eventPublisher);
        }

        @Test
        void shouldRejectSubmissionWhenAttemptDoesNotBelongToStudent() {

                when(userRepository.findByEmailIgnoreCase(
                                "student@example.com"))
                                .thenReturn(Optional.of(student));

                when(attemptRepository.findByIdAndStudentIdForUpdate(
                                1L, 10L))
                                .thenReturn(Optional.empty());

                assertThrows(
                                ResponseStatusException.class,
                                () -> examAnswerService.submitAttempt(
                                                1L,
                                                "student@example.com"));

                verify(attemptRepository).findByIdAndStudentIdForUpdate(
                                1L, 10L);

                verify(attemptRepository, never()).save(any());

                verifyNoInteractions(eventPublisher);
        }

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
                                .thenReturn(LocalDateTime.now().minusMinutes(1));

                Exam exam = mock(Exam.class);

                when(attempt.getExam()).thenReturn(exam);

                when(exam.getId()).thenReturn(5L);
                when(exam.getTitle()).thenReturn("Java Assessment");
                when(exam.getTotalMarks()).thenReturn(10.0);

                when(attempt.getAllocatedQuestions())
                                .thenReturn(List.of());

                when(attempt.getStartedAt())
                                .thenReturn(LocalDateTime.now().minusHours(1));

                var result = examAnswerService.expireAttempt(attempt);

                assertNotNull(result);
                assertEquals(AttemptStatus.EXPIRED, result.status());
                assertEquals(0.0, result.score());
                assertEquals(10.0, result.totalMarks());

                verify(attemptRepository).findByIdAndStudentIdForUpdate(
                                1L, 10L);

                verify(attempt).setStatus(AttemptStatus.EXPIRED);
                verify(attemptRepository).save(attempt);

                verifyNoInteractions(eventPublisher);
        }
}
