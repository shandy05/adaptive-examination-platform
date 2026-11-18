
package com.examplatform.dto.attempt;

import com.examplatform.enums.Difficulty;
import com.examplatform.enums.QuestionType;

import java.util.List;

public record AttemptQuestionResponse(
        Long questionId,
        int questionOrder,
        String questionText,
        String subject,
        String topic,
        Difficulty difficulty,
        QuestionType type,
        double marks,
        List<OptionResponse> options) {
    public record OptionResponse(
            Long optionId,
            String optionText) {
    }
}
