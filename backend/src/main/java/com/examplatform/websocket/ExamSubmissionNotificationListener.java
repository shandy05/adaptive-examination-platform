
package com.examplatform.websocket;

import com.examplatform.event.ExamSubmissionEvent;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class ExamSubmissionNotificationListener {

    private final RealTimeNotificationService notificationService;

    public ExamSubmissionNotificationListener(
            RealTimeNotificationService notificationService) {

        this.notificationService = notificationService;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handleExamSubmission(
            ExamSubmissionEvent event) {

        notificationService.broadcastExamSubmission(
                event.notification().examId(),
                event.notification());
    }
}
