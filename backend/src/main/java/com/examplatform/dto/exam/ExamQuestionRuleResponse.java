
package com.examplatform.dto.exam;

import com.examplatform.enums.Difficulty;

public record ExamQuestionRuleResponse(
        Long id,
        Long examId,
        Difficulty difficulty,
        int questionCount) {
}
