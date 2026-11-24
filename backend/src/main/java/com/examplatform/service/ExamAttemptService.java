
package com.examplatform.service;

import com.examplatform.dto.attempt.AttemptQuestionResponse;
import com.examplatform.dto.attempt.AttemptResponse;

import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamAttempt;
import com.examplatform.entity.ExamAttemptQuestion;
import com.examplatform.entity.ExamQuestionRule;
import com.examplatform.entity.Question;
import com.examplatform.entity.QuestionOption;

import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.Difficulty;
import com.examplatform.enums.ExamStatus;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.enums.Role;

import com.examplatform.repository.ExamAssignmentRepository;
import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.repository.ExamQuestionRuleRepository;
import com.examplatform.repository.ExamRepository;
import com.examplatform.repository.QuestionRepository;
import com.examplatform.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class ExamAttemptService {

        private final ExamAttemptRepository attemptRepository;
        private final ExamQuestionRuleRepository ruleRepository;
        private final ExamRepository examRepository;
        private final QuestionRepository questionRepository;
        private final UserRepository userRepository;
        private final ExamAssignmentRepository assignmentRepository;

        public ExamAttemptService(
                        ExamAttemptRepository attemptRepository,
                        ExamQuestionRuleRepository ruleRepository,
                        ExamRepository examRepository,
                        QuestionRepository questionRepository,
                        UserRepository userRepository,
                        ExamAssignmentRepository assignmentRepository) {

                this.attemptRepository = attemptRepository;
                this.ruleRepository = ruleRepository;
                this.examRepository = examRepository;
                this.questionRepository = questionRepository;
                this.userRepository = userRepository;
                this.assignmentRepository = assignmentRepository;
        }

        @Transactional
        public ExamAttempt startAttempt(
                        Long examId,
                        String studentEmail) {

                AppUser student = userRepository
                                .findByEmailIgnoreCase(studentEmail)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Student account not found"));

                if (student.getRole() != Role.STUDENT) {
                        throw new ResponseStatusException(
                                        HttpStatus.FORBIDDEN,
                                        "Only students can start examinations");
                }

                if (!student.isEnabled()) {
                        throw new ResponseStatusException(
                                        HttpStatus.FORBIDDEN,
                                        "Your account is disabled");
                }

                Exam exam = examRepository
                                .findById(examId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Examination not found"));

                boolean assigned = assignmentRepository
                                .existsByExamIdAndStudentIdAndActiveTrue(
                                                examId,
                                                student.getId());

                if (!assigned) {
                        throw new ResponseStatusException(
                                        HttpStatus.FORBIDDEN,
                                        "You are not assigned to this examination");
                }

                LocalDateTime now = LocalDateTime.now();

                List<ExamAttempt> existingAttempts = attemptRepository
                                .findByExamIdAndStudentId(
                                                examId,
                                                student.getId());

                if (existingAttempts.size() > 1) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Multiple attempts already exist for this examination. Contact support");
                }

                if (!existingAttempts.isEmpty()) {

                        ExamAttempt existing = existingAttempts.get(0);

                        if (existing.getStatus() == AttemptStatus.SUBMITTED) {
                                throw new ResponseStatusException(
                                                HttpStatus.CONFLICT,
                                                "You have already submitted this examination");
                        }

                        if (existing.getStatus() == AttemptStatus.EXPIRED) {
                                throw new ResponseStatusException(
                                                HttpStatus.CONFLICT,
                                                "Your previous examination attempt has expired. Another attempt is not allowed");
                        }

                        if (existing.getStatus() == AttemptStatus.IN_PROGRESS) {

                                LocalDateTime deadline = existing.getDeadlineAt();

                                if (deadline != null && now.isBefore(deadline)) {
                                        return existing;
                                }

                                throw new ResponseStatusException(
                                                HttpStatus.CONFLICT,
                                                "Your examination attempt has reached its deadline. Another attempt is not allowed");
                        }

                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "An examination attempt already exists");
                }

                if (exam.getStatus() != ExamStatus.LIVE) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "This examination is not currently live");
                }

                if (now.isBefore(exam.getStartTime())
                                || !now.isBefore(exam.getEndTime())) {

                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Examination is outside its scheduled time");
                }

                List<ExamQuestionRule> rules = ruleRepository.findByExamId(examId);

                if (rules.isEmpty()) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "No question allocation rules configured");
                }

                List<Question> selectedQuestions;

                if (exam.getSelectionMode() == QuestionSelectionMode.ADAPTIVE) {

                        selectedQuestions = allocateInitialAdaptiveQuestion(
                                        exam,
                                        rules);
                } else {
                        selectedQuestions = allocateFixedQuestions(
                                        exam,
                                        rules);
                }

                ExamAttempt attempt = new ExamAttempt();

                attempt.setExam(exam);
                attempt.setStudent(student);
                attempt.setStartedAt(now);

                LocalDateTime deadline = now.plusMinutes(exam.getDurationMinutes());

                attempt.setDeadlineAt(
                                deadline.isBefore(exam.getEndTime())
                                                ? deadline
                                                : exam.getEndTime());

                attempt.setStatus(AttemptStatus.IN_PROGRESS);

                Collections.shuffle(selectedQuestions);

                int questionOrder = 1;

                for (Question question : selectedQuestions) {

                        ExamAttemptQuestion allocated = new ExamAttemptQuestion();

                        allocated.setQuestion(question);
                        allocated.setQuestionOrder(questionOrder++);

                        attempt.addAllocatedQuestion(allocated);
                }

                return attemptRepository.save(attempt);
        }

        private List<Question> allocateFixedQuestions(
                        Exam exam,
                        List<ExamQuestionRule> rules) {

                List<Question> selectedQuestions = new ArrayList<>();
                Set<Long> selectedIds = new HashSet<>();

                for (ExamQuestionRule rule : rules) {

                        List<Question> availableQuestions = getAvailableQuestions(
                                        exam,
                                        rule.getDifficulty());

                        if (availableQuestions.size() < rule.getQuestionCount()) {

                                throw new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "Insufficient active questions for "
                                                                + rule.getDifficulty());
                        }

                        Collections.shuffle(availableQuestions);

                        int added = 0;

                        for (Question question : availableQuestions) {

                                if (selectedIds.add(question.getId())) {

                                        selectedQuestions.add(question);
                                        added++;

                                        if (added == rule.getQuestionCount()) {
                                                break;
                                        }
                                }
                        }

                        if (added != rule.getQuestionCount()) {
                                throw new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "Unable to allocate the required questions");
                        }
                }

                double allocatedMarks = selectedQuestions.stream()
                                .mapToDouble(Question::getMarks)
                                .sum();

                if (Math.abs(allocatedMarks - exam.getTotalMarks()) > 0.0001) {

                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Allocated question marks total "
                                                        + allocatedMarks
                                                        + ", but examination total marks are "
                                                        + exam.getTotalMarks());
                }

                return selectedQuestions;
        }

        private List<Question> allocateInitialAdaptiveQuestion(
                        Exam exam,
                        List<ExamQuestionRule> rules) {

                Integer targetQuestionCount = exam.getAdaptiveQuestionCount();

                if (targetQuestionCount == null
                                || targetQuestionCount <= 0) {

                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Invalid adaptive question count");
                }

                int totalPoolQuestions = rules.stream()
                                .mapToInt(ExamQuestionRule::getQuestionCount)
                                .sum();

                if (totalPoolQuestions < targetQuestionCount) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Configured question pool is smaller than the adaptive target");
                }

                List<Question> mediumQuestions = new ArrayList<>();

                for (ExamQuestionRule rule : rules) {

                        List<Question> availableQuestions = getAvailableQuestions(
                                        exam,
                                        rule.getDifficulty());

                        if (availableQuestions.size() < rule.getQuestionCount()) {

                                throw new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "Insufficient active questions for "
                                                                + rule.getDifficulty());
                        }

                        Collections.shuffle(availableQuestions);

                        List<Question> pool = availableQuestions.subList(
                                        0,
                                        rule.getQuestionCount());

                        if (rule.getDifficulty() == Difficulty.MEDIUM) {
                                mediumQuestions.addAll(pool);
                        }
                }

                if (!mediumQuestions.isEmpty()) {
                        return new ArrayList<>(
                                        List.of(mediumQuestions.get(0)));
                }

                for (Difficulty difficulty : List.of(
                                Difficulty.EASY,
                                Difficulty.HARD)) {

                        for (ExamQuestionRule rule : rules) {

                                if (rule.getDifficulty() == difficulty) {

                                        List<Question> availableQuestions = getAvailableQuestions(
                                                        exam,
                                                        difficulty);

                                        Collections.shuffle(availableQuestions);

                                        return new ArrayList<>(
                                                        List.of(availableQuestions.get(0)));
                                }
                        }
                }

                throw new ResponseStatusException(
                                HttpStatus.BAD_REQUEST,
                                "No suitable initial adaptive question is available");
        }

        private List<Question> getAvailableQuestions(
                        Exam exam,
                        Difficulty difficulty) {

                return new ArrayList<>(
                                questionRepository.findAll()
                                                .stream()
                                                .filter(Question::isActive)
                                                .filter(question -> question.getSubject() != null)
                                                .filter(question -> question.getSubject()
                                                                .equalsIgnoreCase(
                                                                                exam.getSubject()))
                                                .filter(question -> question.getDifficulty() == difficulty)
                                                .toList());
        }

        @Transactional(readOnly = true)
        public ExamAttempt getAttempt(
                        Long attemptId,
                        String studentEmail) {

                AppUser student = userRepository
                                .findByEmailIgnoreCase(studentEmail)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Student account not found"));

                if (student.getRole() != Role.STUDENT) {
                        throw new ResponseStatusException(
                                        HttpStatus.FORBIDDEN,
                                        "Only students can access examination attempts");
                }

                return attemptRepository
                                .findByIdAndStudentId(
                                                attemptId,
                                                student.getId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Examination attempt not found"));
        }

        @Transactional
        public AttemptResponse startAttemptResponse(
                        Long examId,
                        String studentEmail) {

                ExamAttempt attempt = startAttempt(examId, studentEmail);

                return mapToResponse(attempt);
        }

        @Transactional(readOnly = true)
        public AttemptResponse getAttemptResponse(
                        Long attemptId,
                        String studentEmail) {

                ExamAttempt attempt = getAttempt(attemptId, studentEmail);

                return mapToResponse(attempt);
        }

        private AttemptResponse mapToResponse(
                        ExamAttempt attempt) {

                List<AttemptQuestionResponse> questions = attempt.getAllocatedQuestions()
                                .stream()
                                .map(this::mapQuestionToResponse)
                                .toList();

                return new AttemptResponse(
                                attempt.getId(),
                                attempt.getExam().getId(),
                                attempt.getExam().getTitle(),
                                attempt.getStartedAt(),
                                attempt.getDeadlineAt(),
                                attempt.getStatus(),
                                questions,
                                attempt.getExam().getSelectionMode(),
                                attempt.getExam().getAdaptiveQuestionCount());
        }

        private AttemptQuestionResponse mapQuestionToResponse(
                        ExamAttemptQuestion allocatedQuestion) {

                Question question = allocatedQuestion.getQuestion();

                List<AttemptQuestionResponse.OptionResponse> options = question.getOptions()
                                .stream()
                                .map(this::mapOptionToResponse)
                                .toList();

                // NEW: Return the student's previously saved answer.
                // Do not expose whether the selected option is correct.
                Long selectedOptionId = allocatedQuestion.getSelectedOption() == null
                                ? null
                                : allocatedQuestion.getSelectedOption().getId();

                return new AttemptQuestionResponse(
                                question.getId(),
                                allocatedQuestion.getQuestionOrder(),
                                question.getQuestionText(),
                                question.getSubject(),
                                question.getTopic(),
                                question.getDifficulty(),
                                question.getType(),
                                question.getMarks(),
                                options,
                                selectedOptionId);
        }

        private AttemptQuestionResponse.OptionResponse mapOptionToResponse(
                        QuestionOption option) {

                return new AttemptQuestionResponse.OptionResponse(
                                option.getId(),
                                option.getOptionText());
        }
}
