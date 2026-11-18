
package com.examplatform.dto.attempt;

public record SubmitAnswerResponse(
        Long attemptId,
        Long questionId,
        Long selectedOptionId,
        String message) {
}
