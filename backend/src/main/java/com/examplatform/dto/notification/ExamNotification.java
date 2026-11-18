
package com.examplatform.dto.notification;

import java.time.LocalDateTime;

public record ExamNotification(
        Long examId,
        String examTitle,
        String eventType,
        String message,
        LocalDateTime timestamp) {
    public ExamNotification(
            Long examId,
            String examTitle,
            String eventType,
            String message) {
        this(
                examId,
                examTitle,
                eventType,
                message,
                LocalDateTime.now());
    }
}
