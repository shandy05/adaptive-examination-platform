
package com.examplatform.dto.analytics;

import com.examplatform.enums.AttemptStatus;

import java.time.LocalDateTime;

public record StudentPerformanceResponse(
        Long studentId,
        String studentName,
        String studentEmail,
        Long attemptId,
        AttemptStatus status,
        double score,
        double totalMarks,
        double percentage,
        boolean passed,
        LocalDateTime startedAt,
        LocalDateTime submittedAt) {
}
