
package com.examplatform.service;

import com.examplatform.dto.attempt.AttemptQuestionResponse;
import com.examplatform.entity.AppUser;
import com.examplatform.entity.ExamAttempt;
import com.examplatform.entity.ExamAttemptQuestion;
import com.examplatform.entity.ExamQuestionRule;
import com.examplatform.entity.Question;
import com.examplatform.entity.QuestionOption;
import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.Difficulty;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.repository.ExamQuestionRuleRepository;
import com.examplatform.repository.QuestionRepository;
import com.examplatform.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class AdaptiveQuestionSelectionService {

        private final ExamAttemptRepository attemptRepository;
        private final ExamQuestionRuleRepository ruleRepository;
        private final QuestionRepository questionRepository;
        private final UserRepository userRepository;

        public AdaptiveQuestionSelectionService(
                        ExamAttemptRepository attemptRepository,
                        ExamQuestionRuleRepository ruleRepository,
                        QuestionRepository questionRepository,
                        UserRepository userRepository) {

                this.attemptRepository = attemptRepository;
                this.ruleRepository = ruleRepository;
                this.questionRepository = questionRepository;
                this.userRepository = userRepository;
        }

        @Transactional
        public AttemptQuestionResponse getNextQuestion(
                        Long attemptId,
                        String studentEmail) {

                AppUser student = userRepository.findByEmailIgnoreCase(studentEmail)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Student account not found"));

                ExamAttempt attempt = attemptRepository
                                .findByIdAndStudentIdForUpdate(attemptId, student.getId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Examination attempt not found"));

                if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "This examination attempt is no longer active");
                }

                if (!LocalDateTime.now().isBefore(attempt.getDeadlineAt())) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "The examination deadline has passed");
                }

                if (attempt.getExam().getSelectionMode() != QuestionSelectionMode.ADAPTIVE) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Next-question selection is only available for adaptive examinations");
                }

                Integer targetCount = attempt.getExam().getAdaptiveQuestionCount();

                if (targetCount == null || targetCount <= 0) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Invalid adaptive question count");
                }

                List<ExamAttemptQuestion> allocatedQuestions = attempt.getAllocatedQuestions();

                if (allocatedQuestions.size() >= targetCount) {
                        return null;
                }

                boolean unansweredQuestionExists = allocatedQuestions.stream()
                                .anyMatch(question -> question.getSelectedOption() == null);

                if (unansweredQuestionExists) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Please answer the current question before requesting the next question");
                }

                List<ExamQuestionRule> rules = ruleRepository.findByExamId(attempt.getExam().getId());

                if (rules.isEmpty()) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "No question allocation rules configured");
                }

                Difficulty desiredDifficulty = determineNextDifficulty(allocatedQuestions);

                Question nextQuestion = selectQuestion(
                                attempt,
                                rules,
                                desiredDifficulty);

                ExamAttemptQuestion allocated = new ExamAttemptQuestion();
                allocated.setQuestion(nextQuestion);
                allocated.setQuestionOrder(allocatedQuestions.size() + 1);

                attempt.addAllocatedQuestion(allocated);
                attemptRepository.save(attempt);

                return mapQuestionToResponse(allocated);
        }

        private Difficulty determineNextDifficulty(
                        List<ExamAttemptQuestion> allocatedQuestions) {

                List<ExamAttemptQuestion> answeredQuestions = allocatedQuestions.stream()
                                .filter(question -> question.getSelectedOption() != null)
                                .sorted(Comparator.comparingInt(
                                                ExamAttemptQuestion::getQuestionOrder))
                                .toList();

                if (answeredQuestions.size() < 5) {
                        return Difficulty.MEDIUM;
                }

                List<ExamAttemptQuestion> latestFive = answeredQuestions.subList(
                                answeredQuestions.size() - 5,
                                answeredQuestions.size());

                long correctAnswers = latestFive.stream()
                                .filter(question -> question.getSelectedOption().isCorrect())
                                .count();

                /*
                 * Use the highest difficulty from the latest five questions
                 * as the baseline.
                 *
                 * This prevents a fallback question from an easier pool
                 * from incorrectly lowering the student's adaptive level.
                 */
                Difficulty currentDifficulty = latestFive.stream()
                                .map(question -> question.getQuestion().getDifficulty())
                                .max(Comparator.comparingInt(Enum::ordinal))
                                .orElse(Difficulty.MEDIUM);

                if (correctAnswers >= 4) {
                        return increaseDifficulty(currentDifficulty);
                }

                if (correctAnswers <= 2) {
                        return decreaseDifficulty(currentDifficulty);
                }

                return currentDifficulty;
        }

        private Difficulty increaseDifficulty(Difficulty difficulty) {

                return switch (difficulty) {
                        case EASY -> Difficulty.MEDIUM;
                        case MEDIUM -> Difficulty.HARD;
                        case HARD -> Difficulty.HARD;
                };
        }

        private Difficulty decreaseDifficulty(Difficulty difficulty) {

                return switch (difficulty) {
                        case HARD -> Difficulty.MEDIUM;
                        case MEDIUM -> Difficulty.EASY;
                        case EASY -> Difficulty.EASY;
                };
        }

        private Question selectQuestion(
                        ExamAttempt attempt,
                        List<ExamQuestionRule> rules,
                        Difficulty desiredDifficulty) {

                Set<Long> allocatedQuestionIds = new HashSet<>();
                Set<Difficulty> availableDifficulties = new HashSet<>();

                for (ExamAttemptQuestion allocated : attempt.getAllocatedQuestions()) {

                        allocatedQuestionIds.add(
                                        allocated.getQuestion().getId());
                }

                for (ExamQuestionRule rule : rules) {

                        long alreadyAllocated = attempt.getAllocatedQuestions()
                                        .stream()
                                        .filter(question -> question.getQuestion().getDifficulty() == rule
                                                        .getDifficulty())
                                        .count();

                        if (alreadyAllocated >= rule.getQuestionCount()) {
                                continue;
                        }

                        List<Question> availableQuestions = questionRepository
                                        .findBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                        attempt.getExam().getSubject(),
                                                        rule.getDifficulty());

                        boolean hasUnusedQuestion = availableQuestions.stream()
                                        .anyMatch(question -> !allocatedQuestionIds.contains(question.getId()));

                        if (hasUnusedQuestion) {
                                availableDifficulties.add(rule.getDifficulty());
                        }
                }

                if (availableDifficulties.isEmpty()) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "No unused questions remain in the configured adaptive pools");
                }

                Difficulty selectedDifficulty = availableDifficulties.stream()
                                .min(Comparator
                                                .comparingInt((Difficulty difficulty) -> Math.abs(
                                                                difficulty.ordinal()
                                                                                - desiredDifficulty.ordinal()))
                                                .thenComparing(Comparator.reverseOrder()))
                                .orElseThrow();

                ExamQuestionRule selectedRule = rules.stream()
                                .filter(rule -> rule.getDifficulty() == selectedDifficulty)
                                .findFirst()
                                .orElseThrow();

                long alreadyAllocated = attempt.getAllocatedQuestions()
                                .stream()
                                .filter(question -> question.getQuestion().getDifficulty() == selectedDifficulty)
                                .count();

                if (alreadyAllocated >= selectedRule.getQuestionCount()) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "The configured question pool limit has been reached");
                }

                List<Question> candidates = new ArrayList<>(
                                questionRepository
                                                .findBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                                attempt.getExam().getSubject(),
                                                                selectedDifficulty));

                candidates.removeIf(question -> allocatedQuestionIds.contains(question.getId()));

                if (candidates.isEmpty()) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "No unused questions remain for " + selectedDifficulty);
                }

                return candidates.get(
                                java.util.concurrent.ThreadLocalRandom.current()
                                                .nextInt(candidates.size()));
        }

        private AttemptQuestionResponse mapQuestionToResponse(
                        ExamAttemptQuestion allocatedQuestion) {

                Question question = allocatedQuestion.getQuestion();

                List<AttemptQuestionResponse.OptionResponse> options = question.getOptions().stream()
                                .map(this::mapOptionToResponse)
                                .toList();

                return new AttemptQuestionResponse(
                                question.getId(),
                                allocatedQuestion.getQuestionOrder(),
                                question.getQuestionText(),
                                question.getSubject(),
                                question.getTopic(),
                                question.getDifficulty(),
                                question.getType(),
                                question.getMarks(),
                                options);
        }

        private AttemptQuestionResponse.OptionResponse mapOptionToResponse(
                        QuestionOption option) {

                return new AttemptQuestionResponse.OptionResponse(
                                option.getId(),
                                option.getOptionText());
        }
}
