
package com.examplatform.websocket;

import com.examplatform.dto.notification.ExamSubmissionNotification;
import com.examplatform.event.ExamSubmissionEvent;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.lang.reflect.Method;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamSubmissionNotificationListenerTest {

    @Mock
    private RealTimeNotificationService notificationService;

    private ExamSubmissionNotificationListener listener;

    @BeforeEach
    void setUp() {

        listener = new ExamSubmissionNotificationListener(
                notificationService);
    }

    @Test
    void shouldBroadcastExamSubmissionNotification() {

        LocalDateTime submittedAt = LocalDateTime.now();

        ExamSubmissionNotification notification = new ExamSubmissionNotification(
                5L,
                "Java Assessment",
                100L,
                10L,
                "Test Student",
                85.0,
                submittedAt,
                "EXAM_SUBMITTED",
                "A student has submitted the examination.");

        ExamSubmissionEvent event = new ExamSubmissionEvent(notification);

        listener.handleExamSubmission(event);

        verify(notificationService).broadcastExamSubmission(
                5L,
                notification);

        verifyNoMoreInteractions(notificationService);
    }

    @Test
    void shouldNotBroadcastExamStatusUpdate() {

        LocalDateTime submittedAt = LocalDateTime.now();

        ExamSubmissionNotification notification = new ExamSubmissionNotification(
                7L,
                "Database Assessment",
                200L,
                15L,
                "Another Student",
                90.0,
                submittedAt,
                "EXAM_SUBMITTED",
                "A student has submitted the examination.");

        ExamSubmissionEvent event = new ExamSubmissionEvent(notification);

        listener.handleExamSubmission(event);

        verify(notificationService).broadcastExamSubmission(
                7L,
                notification);

        verify(notificationService, never())
                .broadcastExamUpdate(anyLong(), any());

        verify(notificationService, never())
                .sendStudentNotification(anyString(), any());
    }

    @Test
    void shouldRunListenerOnlyAfterTransactionCommit()
            throws NoSuchMethodException {

        Method method = ExamSubmissionNotificationListener.class.getMethod(
                "handleExamSubmission",
                ExamSubmissionEvent.class);

        TransactionalEventListener annotation = method.getAnnotation(
                TransactionalEventListener.class);

        assertNotNull(
                annotation,
                "Listener must have TransactionalEventListener annotation");

        assertEquals(
                TransactionPhase.AFTER_COMMIT,
                annotation.phase());

        assertFalse(
                annotation.fallbackExecution(),
                "Listener must not execute without an active transaction");
    }
}
