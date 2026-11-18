
package com.examplatform.dto.attempt;

import jakarta.validation.constraints.NotNull;

public record SubmitAnswerRequest(

        @NotNull(message = "Question ID is required") Long questionId,

        @NotNull(message = "Selected option ID is required") Long selectedOptionId

) {
}
