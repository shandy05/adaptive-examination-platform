
package com.examplatform.dto.question;

import com.examplatform.enums.Difficulty;
import com.examplatform.enums.QuestionType;

import java.util.List;

public record StudentQuestionResponse(
                Long id,
                String questionText,
                String subject,
                String topic,
                Difficulty difficulty,
                QuestionType type,
                double marks,
                List<StudentOptionResponse> options) {

        public record StudentOptionResponse(
                        Long id,
                        String optionText) {
        }
}
