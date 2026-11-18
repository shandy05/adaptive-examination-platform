
package com.examplatform.dto.question;

import com.examplatform.enums.Difficulty;
import com.examplatform.enums.QuestionType;

import java.time.LocalDateTime;
import java.util.List;

public record QuestionResponse(
                Long id,
                String questionText,
                String subject,
                String topic,
                Difficulty difficulty,
                QuestionType type,
                double marks,
                boolean active,
                String createdBy,
                LocalDateTime createdAt,
                List<OptionResponse> options) {

        public record OptionResponse(
                        Long id,
                        String optionText,
                        boolean correct) {
        }
}
