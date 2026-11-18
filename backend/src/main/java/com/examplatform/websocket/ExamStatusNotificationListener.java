
package com.examplatform.websocket;

import com.examplatform.event.ExamStatusChangedEvent;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class ExamStatusNotificationListener {

    private final RealTimeNotificationService notificationService;

    public ExamStatusNotificationListener(
            RealTimeNotificationService notificationService) {

        this.notificationService = notificationService;
    }

    @TransactionalEventListener(
            phase = TransactionPhase.AFTER_COMMIT
    )
    public void handleExamStatusChanged(
            ExamStatusChangedEvent event) {

        notificationService.broadcastExamUpdate(
                event.notification().examId(),
                event.notification()
        );
    }
}
