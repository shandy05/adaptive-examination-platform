
package com.examplatform.service;

import com.examplatform.dto.question.QuestionRequest;
import com.examplatform.dto.question.QuestionResponse;
import com.examplatform.dto.question.StudentQuestionResponse;

import com.examplatform.entity.AppUser;
import com.examplatform.entity.Question;
import com.examplatform.entity.QuestionOption;

import com.examplatform.enums.Difficulty;
import com.examplatform.enums.QuestionType;
import com.examplatform.enums.Role;

import com.examplatform.repository.ExamAttemptQuestionRepository;
import com.examplatform.repository.QuestionRepository;
import com.examplatform.repository.UserRepository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.List;

@Service
public class QuestionService {

        private final QuestionRepository questionRepository;
        private final UserRepository userRepository;
        private final ExamAttemptQuestionRepository attemptQuestionRepository;

        public QuestionService(
                        QuestionRepository questionRepository,
                        UserRepository userRepository,
                        ExamAttemptQuestionRepository attemptQuestionRepository) {

                this.questionRepository = questionRepository;
                this.userRepository = userRepository;
                this.attemptQuestionRepository = attemptQuestionRepository;
        }

        @Transactional
        public QuestionResponse createQuestion(
                        QuestionRequest request,
                        Authentication authentication) {

                validateQuestion(request);

                AppUser creator = userRepository
                                .findByEmailIgnoreCase(authentication.getName())
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Question creator not found"));

                Question question = new Question();

                question.setQuestionText(request.questionText().trim());
                question.setSubject(request.subject().trim());
                question.setTopic(request.topic().trim());
                question.setDifficulty(request.difficulty());
                question.setType(request.type());
                question.setMarks(request.marks());
                question.setActive(true);
                question.setCreatedBy(creator);

                addOptions(question, request.options());

                Question savedQuestion = questionRepository.save(question);

                return mapToQuestionResponse(savedQuestion);
        }

        @Transactional
        public QuestionResponse updateQuestion(
                        Long id,
                        QuestionRequest request,
                        Authentication authentication) {

                validateQuestion(request);

                Question question = questionRepository.findById(id)
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Question not found"));

                verifyOwnership(question, authentication);

                List<QuestionOption> existingOptions = getOrderedOptions(question);

                boolean hasAttempts = attemptQuestionRepository.existsByQuestion_Id(id);

                if (hasAttempts) {

                        if (!isAssessmentContentUnchanged(
                                        question,
                                        existingOptions,
                                        request)) {

                                throw new ResponseStatusException(
                                                HttpStatus.CONFLICT,
                                                "This question has existing examination attempts. "
                                                                + "Only its topic can be edited.");
                        }

                        // Preserve historical examination content and answers.
                        question.setTopic(request.topic().trim());

                } else {

                        // This question has not appeared in an exam attempt.
                        // Update the existing entities without deleting option IDs.
                        question.setQuestionText(
                                        request.questionText().trim());

                        question.setSubject(
                                        request.subject().trim());

                        question.setTopic(
                                        request.topic().trim());

                        question.setDifficulty(
                                        request.difficulty());

                        question.setType(
                                        request.type());

                        question.setMarks(
                                        request.marks());

                        updateExistingOptions(
                                        existingOptions,
                                        request.options());
                }

                Question updatedQuestion = questionRepository.save(question);

                return mapToQuestionResponse(updatedQuestion);
        }

        @Transactional
        public void deleteQuestion(
                        Long id,
                        Authentication authentication) {

                Question question = questionRepository.findById(id)
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Question not found"));

                verifyOwnership(question, authentication);

                question.setActive(false);

                questionRepository.save(question);
        }

        @Transactional(readOnly = true)
        public List<QuestionResponse> getAllQuestions() {

                return questionRepository.findAll()
                                .stream()
                                .map(this::mapToQuestionResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public QuestionResponse getQuestionById(Long id) {

                Question question = questionRepository.findById(id)
                                .orElseThrow(() -> new IllegalArgumentException(
                                                "Question not found"));

                return mapToQuestionResponse(question);
        }

        @Transactional(readOnly = true)
        public Page<QuestionResponse> searchQuestions(
                        String subject,
                        String topic,
                        Difficulty difficulty,
                        Boolean active,
                        Pageable pageable) {

                Specification<Question> specification = (root, query, criteriaBuilder) -> criteriaBuilder.conjunction();

                if (subject != null && !subject.isBlank()) {

                        specification = specification.and(
                                        (root, query, criteriaBuilder) -> criteriaBuilder.like(
                                                        criteriaBuilder.lower(
                                                                        root.get("subject")),
                                                        "%" + subject.trim().toLowerCase() + "%"));
                }

                if (topic != null && !topic.isBlank()) {

                        specification = specification.and(
                                        (root, query, criteriaBuilder) -> criteriaBuilder.like(
                                                        criteriaBuilder.lower(
                                                                        root.get("topic")),
                                                        "%" + topic.trim().toLowerCase() + "%"));
                }

                if (difficulty != null) {

                        specification = specification.and(
                                        (root, query, criteriaBuilder) -> criteriaBuilder.equal(
                                                        root.get("difficulty"),
                                                        difficulty));
                }

                if (active != null) {

                        specification = specification.and(
                                        (root, query, criteriaBuilder) -> criteriaBuilder.equal(
                                                        root.get("active"),
                                                        active));
                }

                return questionRepository
                                .findAll(specification, pageable)
                                .map(this::mapToQuestionResponse);
        }

        @Transactional(readOnly = true)
        public List<StudentQuestionResponse> getStudentQuestions() {

                return questionRepository.findByActiveTrue()
                                .stream()
                                .map(this::mapToStudentQuestionResponse)
                                .toList();
        }

        private boolean isAssessmentContentUnchanged(
                        Question question,
                        List<QuestionOption> existingOptions,
                        QuestionRequest request) {

                if (!question.getQuestionText().equals(
                                request.questionText().trim())) {
                        return false;
                }

                if (!question.getSubject().equals(
                                request.subject().trim())) {
                        return false;
                }

                if (question.getDifficulty() != request.difficulty()) {
                        return false;
                }

                if (question.getType() != request.type()) {
                        return false;
                }

                if (Double.compare(
                                question.getMarks(),
                                request.marks()) != 0) {
                        return false;
                }

                if (existingOptions.size() != request.options().size()) {
                        return false;
                }

                for (int index = 0; index < existingOptions.size(); index++) {

                        QuestionOption existingOption = existingOptions.get(index);

                        QuestionRequest.OptionRequest requestedOption = request.options().get(index);

                        if (!existingOption.getOptionText().equals(
                                        requestedOption.optionText().trim())) {
                                return false;
                        }

                        if (existingOption.isCorrect() != requestedOption.correct()) {
                                return false;
                        }
                }

                return true;
        }

        private void updateExistingOptions(
                        List<QuestionOption> existingOptions,
                        List<QuestionRequest.OptionRequest> requestedOptions) {

                if (existingOptions.size() != requestedOptions.size()) {

                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Question option count does not match. "
                                                        + "Existing options cannot be replaced safely.");
                }

                for (int index = 0; index < existingOptions.size(); index++) {

                        QuestionOption option = existingOptions.get(index);

                        QuestionRequest.OptionRequest requestedOption = requestedOptions.get(index);

                        option.setOptionText(
                                        requestedOption.optionText().trim());

                        option.setCorrect(
                                        requestedOption.correct());
                }
        }

        private List<QuestionOption> getOrderedOptions(
                        Question question) {

                return question.getOptions()
                                .stream()
                                .sorted(
                                                Comparator.comparing(
                                                                QuestionOption::getId,
                                                                Comparator.nullsLast(
                                                                                Long::compareTo)))
                                .toList();
        }

        private void validateQuestion(QuestionRequest request) {

                if (request == null) {

                        throw new IllegalArgumentException(
                                        "Question details are required");
                }

                if (request.questionText() == null
                                || request.questionText().isBlank()) {

                        throw new IllegalArgumentException(
                                        "Question text is required");
                }

                if (request.questionText().trim().length() > 5000) {

                        throw new IllegalArgumentException(
                                        "Question text cannot exceed 5000 characters");
                }

                if (request.subject() == null
                                || request.subject().isBlank()) {

                        throw new IllegalArgumentException(
                                        "Subject is required");
                }

                if (request.topic() == null
                                || request.topic().isBlank()) {

                        throw new IllegalArgumentException(
                                        "Topic is required");
                }

                if (request.difficulty() == null) {

                        throw new IllegalArgumentException(
                                        "Question difficulty is required");
                }

                if (request.type() == null) {

                        throw new IllegalArgumentException(
                                        "Question type is required");
                }

                if (!Double.isFinite(request.marks())
                                || request.marks() <= 0) {

                        throw new IllegalArgumentException(
                                        "Question marks must be a valid positive number");
                }

                if (request.type() != QuestionType.MCQ) {

                        throw new IllegalArgumentException(
                                        "Only MCQ questions are currently supported");
                }

                if (request.options() == null
                                || request.options().size() != 4) {

                        throw new IllegalArgumentException(
                                        "MCQ questions must have exactly four options");
                }

                long correctAnswers = request.options()
                                .stream()
                                .filter(option -> option != null && option.correct())
                                .count();

                if (correctAnswers != 1) {

                        throw new IllegalArgumentException(
                                        "MCQ questions must have exactly one correct answer");
                }

                for (QuestionRequest.OptionRequest option : request.options()) {

                        if (option == null
                                        || option.optionText() == null
                                        || option.optionText().isBlank()) {

                                throw new IllegalArgumentException(
                                                "Option text cannot be blank");
                        }

                        if (option.optionText().trim().length() > 1000) {

                                throw new IllegalArgumentException(
                                                "Option text cannot exceed 1000 characters");
                        }
                }
        }

        private void addOptions(
                        Question question,
                        List<QuestionRequest.OptionRequest> options) {

                for (QuestionRequest.OptionRequest optionRequest : options) {

                        QuestionOption option = new QuestionOption();

                        option.setOptionText(
                                        optionRequest.optionText().trim());

                        option.setCorrect(
                                        optionRequest.correct());

                        question.addOption(option);
                }
        }

        private void verifyOwnership(
                        Question question,
                        Authentication authentication) {

                boolean isAdmin = authentication.getAuthorities()
                                .stream()
                                .anyMatch(authority -> authority.getAuthority()
                                                .equals("ROLE_ADMIN"));

                boolean isOwner = question.getCreatedBy()
                                .getEmail()
                                .equalsIgnoreCase(authentication.getName());

                if (!isAdmin && !isOwner) {

                        throw new AccessDeniedException(
                                        "You are not allowed to modify this question");
                }
        }

        private QuestionResponse mapToQuestionResponse(
                        Question question) {

                List<QuestionResponse.OptionResponse> options = getOrderedOptions(question)
                                .stream()
                                .map(option -> new QuestionResponse.OptionResponse(
                                                option.getId(),
                                                option.getOptionText(),
                                                option.isCorrect()))
                                .toList();

                return new QuestionResponse(
                                question.getId(),
                                question.getQuestionText(),
                                question.getSubject(),
                                question.getTopic(),
                                question.getDifficulty(),
                                question.getType(),
                                question.getMarks(),
                                question.isActive(),
                                question.getCreatedBy().getEmail(),
                                question.getCreatedAt(),
                                options);
        }

        private StudentQuestionResponse mapToStudentQuestionResponse(
                        Question question) {

                List<StudentQuestionResponse.StudentOptionResponse> options = getOrderedOptions(question)
                                .stream()
                                .map(option -> new StudentQuestionResponse.StudentOptionResponse(
                                                option.getId(),
                                                option.getOptionText()))
                                .toList();

                return new StudentQuestionResponse(
                                question.getId(),
                                question.getQuestionText(),
                                question.getSubject(),
                                question.getTopic(),
                                question.getDifficulty(),
                                question.getType(),
                                question.getMarks(),
                                options);
        }
}
