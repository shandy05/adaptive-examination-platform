
package com.examplatform.dto.attempt;

import com.examplatform.enums.AttemptStatus;

import java.time.LocalDateTime;

public record AttemptResultResponse(
        Long attemptId,
        Long examId,
        String examTitle,
        AttemptStatus status,
        double score,
        double totalMarks,
        double percentage,
        LocalDateTime startedAt,
        LocalDateTime submittedAt,
        String message) {
}
