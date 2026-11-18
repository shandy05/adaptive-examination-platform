
package com.examplatform.dto.notification;

import java.time.LocalDateTime;

public record ExamSubmissionNotification(
        Long examId,
        String examTitle,
        Long attemptId,
        Long studentId,
        String studentName,
        double score,
        LocalDateTime submittedAt,
        String eventType,
        String message) {
}
