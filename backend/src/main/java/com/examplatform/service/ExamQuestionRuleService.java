
package com.examplatform.service;

import com.examplatform.dto.exam.ExamQuestionRuleRequest;
import com.examplatform.dto.exam.ExamQuestionRuleResponse;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamQuestionRule;
import com.examplatform.enums.Difficulty;
import com.examplatform.enums.ExamStatus;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.repository.ExamQuestionRuleRepository;
import com.examplatform.repository.ExamRepository;
import com.examplatform.repository.QuestionRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class ExamQuestionRuleService {

        private final ExamQuestionRuleRepository ruleRepository;
        private final ExamRepository examRepository;
        private final QuestionRepository questionRepository;

        public ExamQuestionRuleService(
                        ExamQuestionRuleRepository ruleRepository,
                        ExamRepository examRepository,
                        QuestionRepository questionRepository) {

                this.ruleRepository = ruleRepository;
                this.examRepository = examRepository;
                this.questionRepository = questionRepository;
        }

        @Transactional
        public List<ExamQuestionRuleResponse> configureRules(
                        Long examId,
                        List<ExamQuestionRuleRequest> requests,
                        Authentication authentication) {

                if (requests == null || requests.isEmpty()) {
                        throw new IllegalArgumentException(
                                        "At least one difficulty rule is required");
                }

                Exam exam = getAuthorizedExam(examId, authentication);

                if (exam.getStatus() != ExamStatus.DRAFT) {
                        throw new IllegalStateException(
                                        "Question rules can only be configured while the examination is in DRAFT status");
                }

                Set<Difficulty> configuredDifficulties = new HashSet<>();
                int totalPoolQuestions = 0;

                for (ExamQuestionRuleRequest request : requests) {

                        if (request == null || request.difficulty() == null) {
                                throw new IllegalArgumentException(
                                                "Every rule must have a difficulty");
                        }

                        if (request.questionCount() <= 0) {
                                throw new IllegalArgumentException(
                                                "Question count must be greater than zero");
                        }

                        if (!configuredDifficulties.add(request.difficulty())) {
                                throw new IllegalArgumentException(
                                                "Duplicate difficulty: " + request.difficulty());
                        }

                        long availableQuestions = questionRepository
                                        .countBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                        exam.getSubject(),
                                                        request.difficulty());

                        if (request.questionCount() > availableQuestions) {
                                throw new IllegalArgumentException(
                                                "Not enough active " + request.difficulty()
                                                                + " questions for subject "
                                                                + exam.getSubject()
                                                                + ". Available: " + availableQuestions);
                        }

                        totalPoolQuestions += request.questionCount();
                }

                if (exam.getSelectionMode() == QuestionSelectionMode.ADAPTIVE) {

                        Integer targetQuestionCount = exam.getAdaptiveQuestionCount();

                        if (targetQuestionCount == null || targetQuestionCount <= 0) {
                                throw new IllegalArgumentException(
                                                "Adaptive question count must be configured before setting difficulty rules");
                        }

                        if (totalPoolQuestions < targetQuestionCount) {
                                throw new IllegalArgumentException(
                                                "Combined difficulty pool must contain at least "
                                                                + targetQuestionCount
                                                                + " questions. Configured pool: "
                                                                + totalPoolQuestions);
                        }
                }

                ruleRepository.deleteByExamId(examId);

                List<ExamQuestionRule> rules = requests.stream()
                                .map(request -> {
                                        ExamQuestionRule rule = new ExamQuestionRule();
                                        rule.setExam(exam);
                                        rule.setDifficulty(request.difficulty());
                                        rule.setQuestionCount(request.questionCount());
                                        return rule;
                                })
                                .toList();

                return ruleRepository.saveAll(rules)
                                .stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<ExamQuestionRuleResponse> getRules(
                        Long examId,
                        Authentication authentication) {

                getAuthorizedExam(examId, authentication);

                return ruleRepository.findByExamId(examId)
                                .stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        private Exam getAuthorizedExam(
                        Long examId,
                        Authentication authentication) {

                if (examId == null || examId <= 0) {
                        throw new IllegalArgumentException("Invalid examination ID");
                }

                if (authentication == null
                                || !authentication.isAuthenticated()
                                || authentication.getName() == null) {
                        throw new AccessDeniedException(
                                        "Authentication is required to access this examination");
                }

                Exam exam = examRepository.findById(examId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Examination not found"));

                boolean isAdmin = authentication.getAuthorities()
                                .stream()
                                .anyMatch(authority -> authority.getAuthority().equals("ROLE_ADMIN"));

                boolean isOwner = exam.getCreatedBy() != null
                                && exam.getCreatedBy().getEmail() != null
                                && exam.getCreatedBy().getEmail()
                                                .equalsIgnoreCase(authentication.getName());

                if (!isAdmin && !isOwner) {
                        throw new AccessDeniedException(
                                        "You are not allowed to configure this examination");
                }

                return exam;
        }

        private ExamQuestionRuleResponse mapToResponse(
                        ExamQuestionRule rule) {

                return new ExamQuestionRuleResponse(
                                rule.getId(),
                                rule.getExam().getId(),
                                rule.getDifficulty(),
                                rule.getQuestionCount());
        }
}
