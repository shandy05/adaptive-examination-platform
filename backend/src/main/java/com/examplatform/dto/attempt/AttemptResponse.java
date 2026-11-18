
package com.examplatform.dto.attempt;

import com.examplatform.enums.AttemptStatus;

import java.time.LocalDateTime;
import java.util.List;

public record AttemptResponse(
        Long attemptId,
        Long examId,
        String examTitle,
        LocalDateTime startedAt,
        LocalDateTime deadlineAt,
        AttemptStatus status,
        List<AttemptQuestionResponse> questions) {
}
