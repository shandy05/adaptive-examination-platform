
package com.examplatform.dto.attempt;

import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.QuestionSelectionMode;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

public record AttemptResponse(

        Long attemptId,
        Long examId,
        String examTitle,

        LocalDateTime startedAt,
        LocalDateTime deadlineAt,

        AttemptStatus status,

        List<AttemptQuestionResponse> questions,

        QuestionSelectionMode selectionMode,
        Integer adaptiveQuestionCount,

        Long deadlineAtEpochMillis

) {

    /*
     * Preserve the existing constructor used by
     * ExamAttemptService and backend tests.
     *
     * Convert the server-local deadline into an
     * absolute timestamp for frontend countdowns.
     *
     * The application server timezone must remain
     * consistent with the timezone used when
     * scheduling and storing examinations.
     */
    public AttemptResponse(
            Long attemptId,
            Long examId,
            String examTitle,
            LocalDateTime startedAt,
            LocalDateTime deadlineAt,
            AttemptStatus status,
            List<AttemptQuestionResponse> questions,
            QuestionSelectionMode selectionMode,
            Integer adaptiveQuestionCount) {

        this(
                attemptId,
                examId,
                examTitle,
                startedAt,
                deadlineAt,
                status,
                questions,
                selectionMode,
                adaptiveQuestionCount,
                deadlineAt == null
                        ? null
                        : deadlineAt
                                .atZone(ZoneId.systemDefault())
                                .toInstant()
                                .toEpochMilli());
    }
}
