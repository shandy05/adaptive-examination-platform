
package com.examplatform.dto.notification;

import java.time.LocalDateTime;

public record ExamProgressNotification(

        Long examId,

        String examTitle,

        Long attemptId,

        Long studentId,

        String studentName,

        int answeredQuestions,

        int totalQuestions,

        double completionPercentage,

        LocalDateTime timestamp,

        String eventType,

        String message

) {
}
