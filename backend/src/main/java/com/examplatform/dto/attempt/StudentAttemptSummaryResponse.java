
package com.examplatform.dto.attempt;

import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.QuestionSelectionMode;

import java.time.LocalDateTime;

public record StudentAttemptSummaryResponse(

        Long attemptId,
        Long examId,
        String examTitle,

        QuestionSelectionMode selectionMode,
        AttemptStatus status,

        LocalDateTime startedAt,
        LocalDateTime deadlineAt,
        LocalDateTime submittedAt,

        int questionsLoaded,
        long answersSaved,

        boolean resumable

) {
}
