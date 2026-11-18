
package com.examplatform.dto.exam;

import com.examplatform.enums.ExamStatus;
import com.examplatform.enums.QuestionSelectionMode;

import java.time.LocalDateTime;

public record ExamResponse(
        Long id,
        String title,
        String description,
        String subject,
        int durationMinutes,
        double totalMarks,
        LocalDateTime startTime,
        LocalDateTime endTime,
        ExamStatus status,
        QuestionSelectionMode selectionMode,
        Integer adaptiveQuestionCount,
        String createdBy,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {
}
