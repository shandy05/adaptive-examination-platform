
package com.examplatform.websocket;

import com.examplatform.event.ExamProgressEvent;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class ExamProgressNotificationListener {

    private final RealTimeNotificationService notificationService;

    public ExamProgressNotificationListener(
            RealTimeNotificationService notificationService) {

        this.notificationService = notificationService;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handleExamProgress(
            ExamProgressEvent event) {

        notificationService.broadcastStudentProgress(
                event.notification().examId(),
                event.notification());
    }
}
