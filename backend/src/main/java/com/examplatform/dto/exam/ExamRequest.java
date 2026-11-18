
package com.examplatform.dto.exam;

import com.examplatform.enums.QuestionSelectionMode;

import java.time.LocalDateTime;

public record ExamRequest(
        String title,
        String description,
        String subject,
        int durationMinutes,
        double totalMarks,
        LocalDateTime startTime,
        LocalDateTime endTime,
        QuestionSelectionMode selectionMode,
        Integer adaptiveQuestionCount) {
}
