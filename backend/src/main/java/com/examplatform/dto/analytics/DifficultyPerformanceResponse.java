
package com.examplatform.dto.analytics;

import com.examplatform.enums.Difficulty;

public record DifficultyPerformanceResponse(
        Difficulty difficulty,
        long totalQuestions,
        long answeredQuestions,
        long correctAnswers,
        long incorrectAnswers,
        double accuracyPercentage,
        double marksEarned,
        double totalPossibleMarks) {
}
