
package com.examplatform.websocket;

import com.examplatform.dto.notification.ExamNotification;
import com.examplatform.event.ExamStatusChangedEvent;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamStatusNotificationListenerTest {

    @Mock
    private RealTimeNotificationService notificationService;

    private ExamStatusNotificationListener listener;

    @BeforeEach
    void setUp() {

        listener = new ExamStatusNotificationListener(
                notificationService);
    }

    @Test
    void shouldBroadcastExamStartedNotification() {

        ExamNotification notification = new ExamNotification(
                10L,
                "Java Programming Exam",
                "EXAM_STARTED",
                "The examination has started.");

        ExamStatusChangedEvent event = new ExamStatusChangedEvent(notification);

        listener.handleExamStatusChanged(event);

        verify(notificationService).broadcastExamUpdate(
                10L,
                notification);

        verifyNoMoreInteractions(notificationService);
    }

    @Test
    void shouldBroadcastExamCompletedNotification() {

        ExamNotification notification = new ExamNotification(
                15L,
                "Database Examination",
                "EXAM_COMPLETED",
                "The examination has been completed.");

        ExamStatusChangedEvent event = new ExamStatusChangedEvent(notification);

        listener.handleExamStatusChanged(event);

        verify(notificationService).broadcastExamUpdate(
                15L,
                notification);

        verifyNoMoreInteractions(notificationService);
    }

    @Test
    void shouldNotSendStudentNotificationForExamStatusChanges() {

        ExamNotification notification = new ExamNotification(
                20L,
                "Operating Systems Exam",
                "EXAM_STARTED",
                "The examination has started.");

        ExamStatusChangedEvent event = new ExamStatusChangedEvent(notification);

        listener.handleExamStatusChanged(event);

        verify(notificationService).broadcastExamUpdate(
                20L,
                notification);

        verify(notificationService, never())
                .sendStudentNotification(
                        anyString(),
                        any());
    }

    @Test
    void shouldRunListenerOnlyAfterTransactionCommit()
            throws NoSuchMethodException {

        Method method = ExamStatusNotificationListener.class.getMethod(
                "handleExamStatusChanged",
                ExamStatusChangedEvent.class);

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
