
package com.examplatform.websocket;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

@Service
public class RealTimeNotificationService {

    private final SimpMessagingTemplate messagingTemplate;

    public RealTimeNotificationService(
            SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    public void broadcastExamUpdate(
            Long examId,
            Object notification) {

        messagingTemplate.convertAndSend(
                "/topic/exams/" + examId,
                notification);
    }

    public void sendStudentNotification(
            String studentEmail,
            Object notification) {

        messagingTemplate.convertAndSendToUser(
                studentEmail,
                "/queue/notifications",
                notification);
    }

    public void broadcastExamSubmission(
            Long examId,
            Object notification) {

        messagingTemplate.convertAndSend(
                "/topic/exams/" + examId + "/submissions",
                notification);
    }

    public void broadcastStudentProgress(
            Long examId,
            Object notification) {

        messagingTemplate.convertAndSend(
                "/topic/exams/" + examId + "/progress",
                notification);
    }
}
