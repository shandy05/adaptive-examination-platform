
package com.examplatform.dto.question;

import com.examplatform.enums.Difficulty;
import com.examplatform.enums.QuestionType;

import java.util.List;

public record QuestionRequest(
                String questionText,
                String subject,
                String topic,
                Difficulty difficulty,
                QuestionType type,
                double marks,
                List<OptionRequest> options) {

        public record OptionRequest(
                        String optionText,
                        boolean correct) {
        }
}
