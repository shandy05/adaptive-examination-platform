
package com.examplatform.websocket;

import com.examplatform.dto.notification.ExamProgressNotification;
import com.examplatform.event.ExamProgressEvent;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.lang.reflect.Method;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamProgressNotificationListenerTest {

    @Mock
    private RealTimeNotificationService notificationService;

    @InjectMocks
    private ExamProgressNotificationListener listener;

    @Test
    void shouldBroadcastProgressToCorrectExamination() {

        LocalDateTime timestamp = LocalDateTime.of(2026, 11, 22, 4, 15);

        ExamProgressNotification notification = new ExamProgressNotification(
                8L,
                "WebSocket Student Submission Test",
                2L,
                10L,
                "WebSocket Test Student",
                3,
                5,
                60.0,
                timestamp,
                "ANSWER_SAVED",
                "A student saved an answer.");

        ExamProgressEvent event = new ExamProgressEvent(notification);

        listener.handleExamProgress(event);

        verify(notificationService, times(1))
                .broadcastStudentProgress(
                        8L,
                        notification);

        verifyNoMoreInteractions(notificationService);

        assertEquals(8L, notification.examId());
        assertEquals(2L, notification.attemptId());
        assertEquals(10L, notification.studentId());
        assertEquals(3, notification.answeredQuestions());
        assertEquals(5, notification.totalQuestions());
        assertEquals(60.0, notification.completionPercentage());
        assertEquals("ANSWER_SAVED", notification.eventType());
    }

    @Test
    void shouldHandleProgressOnlyAfterTransactionCommit()
            throws NoSuchMethodException {

        Method method = ExamProgressNotificationListener.class.getMethod(
                "handleExamProgress",
                ExamProgressEvent.class);

        TransactionalEventListener annotation = method.getAnnotation(
                TransactionalEventListener.class);

        assertNotNull(
                annotation,
                "Progress listener must use @TransactionalEventListener");

        assertEquals(
                TransactionPhase.AFTER_COMMIT,
                annotation.phase(),
                "Progress notifications must be delivered after commit");

        assertFalse(
                annotation.fallbackExecution(),
                "Progress should not broadcast without a transaction");
    }
}
