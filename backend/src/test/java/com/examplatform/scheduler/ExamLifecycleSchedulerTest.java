
package com.examplatform.scheduler;

import com.examplatform.dto.notification.ExamNotification;
import com.examplatform.entity.Exam;
import com.examplatform.enums.ExamStatus;
import com.examplatform.event.ExamStatusChangedEvent;
import com.examplatform.repository.ExamRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamLifecycleSchedulerTest {

        @Mock
        private ExamRepository examRepository;

        @Mock
        private ApplicationEventPublisher eventPublisher;

        private ExamLifecycleScheduler scheduler;

        @BeforeEach
        void setUp() {

                scheduler = new ExamLifecycleScheduler(
                                examRepository,
                                eventPublisher);
        }

        @Test
        void shouldStartScheduledExams() {

                Exam exam = new Exam();

                exam.setTitle("Test Examination");
                exam.setStatus(ExamStatus.SCHEDULED);
                exam.setStartTime(LocalDateTime.now().minusMinutes(5));
                exam.setEndTime(LocalDateTime.now().plusMinutes(55));

                when(
                                examRepository.findByStatusAndStartTimeLessThanEqual(
                                                eq(ExamStatus.SCHEDULED),
                                                any(LocalDateTime.class)))
                                .thenReturn(List.of(exam));

                when(
                                examRepository.findByStatusAndEndTimeLessThanEqual(
                                                eq(ExamStatus.LIVE),
                                                any(LocalDateTime.class)))
                                .thenReturn(List.of());

                scheduler.updateExamStatuses();

                assertEquals(ExamStatus.LIVE, exam.getStatus());

                ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);

                verify(eventPublisher).publishEvent(eventCaptor.capture());

                assertInstanceOf(
                                ExamStatusChangedEvent.class,
                                eventCaptor.getValue());

                ExamStatusChangedEvent event = (ExamStatusChangedEvent) eventCaptor.getValue();

                ExamNotification notification = event.notification();

                assertEquals(exam.getId(), notification.examId());
                assertEquals("Test Examination", notification.examTitle());
                assertEquals("EXAM_STARTED", notification.eventType());
                assertEquals(
                                "The examination has started.",
                                notification.message());
        }

        @Test
        void shouldCompleteLiveExams() {

                Exam exam = new Exam();

                exam.setTitle("Completed Examination");
                exam.setStatus(ExamStatus.LIVE);
                exam.setStartTime(LocalDateTime.now().minusHours(2));
                exam.setEndTime(LocalDateTime.now().minusMinutes(5));

                when(
                                examRepository.findByStatusAndStartTimeLessThanEqual(
                                                eq(ExamStatus.SCHEDULED),
                                                any(LocalDateTime.class)))
                                .thenReturn(List.of());

                when(
                                examRepository.findByStatusAndEndTimeLessThanEqual(
                                                eq(ExamStatus.LIVE),
                                                any(LocalDateTime.class)))
                                .thenReturn(List.of(exam));

                scheduler.updateExamStatuses();

                assertEquals(ExamStatus.COMPLETED, exam.getStatus());

                ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);

                verify(eventPublisher).publishEvent(eventCaptor.capture());

                assertInstanceOf(
                                ExamStatusChangedEvent.class,
                                eventCaptor.getValue());

                ExamStatusChangedEvent event = (ExamStatusChangedEvent) eventCaptor.getValue();

                ExamNotification notification = event.notification();

                assertEquals(exam.getId(), notification.examId());
                assertEquals("Completed Examination", notification.examTitle());
                assertEquals("EXAM_COMPLETED", notification.eventType());
                assertEquals(
                                "The examination has been completed.",
                                notification.message());
        }

        @Test
        void shouldNotPublishEventsWhenNoExamsNeedStatusChanges() {

                when(
                                examRepository.findByStatusAndStartTimeLessThanEqual(
                                                eq(ExamStatus.SCHEDULED),
                                                any(LocalDateTime.class)))
                                .thenReturn(List.of());

                when(
                                examRepository.findByStatusAndEndTimeLessThanEqual(
                                                eq(ExamStatus.LIVE),
                                                any(LocalDateTime.class)))
                                .thenReturn(List.of());

                scheduler.updateExamStatuses();

                verifyNoInteractions(eventPublisher);
        }
}
