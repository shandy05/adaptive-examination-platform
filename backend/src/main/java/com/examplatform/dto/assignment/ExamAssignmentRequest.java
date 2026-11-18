
package com.examplatform.dto.assignment;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record ExamAssignmentRequest(

        @NotNull(message = "Student ID is required") @Positive(message = "Student ID must be positive") Long studentId

) {
}
