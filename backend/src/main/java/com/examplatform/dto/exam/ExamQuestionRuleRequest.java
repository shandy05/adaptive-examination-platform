
package com.examplatform.dto.exam;

import com.examplatform.enums.Difficulty;

public record ExamQuestionRuleRequest(
        Difficulty difficulty,
        int questionCount) {
}
