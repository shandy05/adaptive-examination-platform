
package com.examplatform.dto.analytics;

import com.examplatform.enums.Difficulty;

public record QuestionAccuracyResponse(
        Long questionId,
        String questionText,
        String subject,
        String topic,
        Difficulty difficulty,
        long timesPresented,
        long timesAnswered,
        long correctAnswers,
        long incorrectAnswers,
        double accuracyPercentage
) {
}
