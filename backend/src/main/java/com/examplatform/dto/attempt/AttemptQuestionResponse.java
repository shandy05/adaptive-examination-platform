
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
                List<OptionResponse> options,

                // Previously saved answer.
                // Null when the question has not been answered.
                Long selectedOptionId

) {

        // Backward-compatible constructor for existing services.
        // Newly allocated adaptive questions have no saved answer.
        public AttemptQuestionResponse(
                        Long questionId,
                        int questionOrder,
                        String questionText,
                        String subject,
                        String topic,
                        Difficulty difficulty,
                        QuestionType type,
                        double marks,
                        List<OptionResponse> options) {

                this(
                                questionId,
                                questionOrder,
                                questionText,
                                subject,
                                topic,
                                difficulty,
                                type,
                                marks,
                                options,
                                null);
        }

        public record OptionResponse(
                        Long optionId,
                        String optionText) {
        }
}
