
package com.examplatform.service;

import com.examplatform.dto.exam.ExamRequest;
import com.examplatform.dto.exam.ExamResponse;
import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamQuestionRule;
import com.examplatform.entity.Question;
import com.examplatform.enums.ExamStatus;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.repository.ExamQuestionRuleRepository;
import com.examplatform.repository.ExamRepository;
import com.examplatform.repository.QuestionRepository;
import com.examplatform.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ExamService {

    private final ExamRepository examRepository;
    private final UserRepository userRepository;
    private final ExamQuestionRuleRepository ruleRepository;
    private final QuestionRepository questionRepository;

    public ExamService(
            ExamRepository examRepository,
            UserRepository userRepository,
            ExamQuestionRuleRepository ruleRepository,
            QuestionRepository questionRepository) {

        this.examRepository = examRepository;
        this.userRepository = userRepository;
        this.ruleRepository = ruleRepository;
        this.questionRepository = questionRepository;
    }

    @Transactional
    public ExamResponse createExam(
            ExamRequest request,
            Authentication authentication) {

        validateExam(request);

        AppUser creator = userRepository
                .findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Exam creator not found"));

        Exam exam = new Exam();

        exam.setTitle(request.title().trim());
        exam.setDescription(request.description() == null
                ? null
                : request.description().trim());
        exam.setSubject(request.subject().trim());
        exam.setDurationMinutes(request.durationMinutes());
        exam.setTotalMarks(request.totalMarks());
        exam.setSelectionMode(resolveSelectionMode(request));
        exam.setAdaptiveQuestionCount(request.adaptiveQuestionCount());
        exam.setStartTime(request.startTime());
        exam.setEndTime(request.endTime());
        exam.setStatus(ExamStatus.DRAFT);
        exam.setCreatedBy(creator);

        return mapToExamResponse(examRepository.save(exam));
    }

    @Transactional
    public ExamResponse updateExam(
            Long examId,
            ExamRequest request,
            Authentication authentication) {

        validateExam(request);

        Exam exam = getAuthorizedExam(examId, authentication);

        if (exam.getStatus() != ExamStatus.DRAFT) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only draft examinations can be updated");
        }

        exam.setTitle(request.title().trim());
        exam.setDescription(request.description() == null
                ? null
                : request.description().trim());
        exam.setSubject(request.subject().trim());
        exam.setDurationMinutes(request.durationMinutes());
        exam.setTotalMarks(request.totalMarks());
        exam.setSelectionMode(resolveSelectionMode(request));
        exam.setAdaptiveQuestionCount(request.adaptiveQuestionCount());
        exam.setStartTime(request.startTime());
        exam.setEndTime(request.endTime());

        return mapToExamResponse(examRepository.save(exam));
    }

    @Transactional
    public ExamResponse scheduleExam(
            Long examId,
            Authentication authentication) {

        Exam exam = getAuthorizedExam(examId, authentication);

        if (exam.getStatus() != ExamStatus.DRAFT) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only draft examinations can be scheduled");
        }

        LocalDateTime now = LocalDateTime.now();

        if (!exam.getStartTime().isAfter(now)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Exam start time must be in the future");
        }

        if (!exam.getEndTime().isAfter(exam.getStartTime())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Exam end time must be after start time");
        }

        validateQuestionAllocation(exam);

        exam.setStatus(ExamStatus.SCHEDULED);

        return mapToExamResponse(examRepository.save(exam));
    }

    private void validateQuestionAllocation(Exam exam) {

        List<ExamQuestionRule> rules =
                ruleRepository.findByExamId(exam.getId());

        if (rules.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Configure question allocation rules before scheduling");
        }

        int configuredQuestionCount = 0;
        double allocatedMarks = 0.0;

        for (ExamQuestionRule rule : rules) {

            List<Question> availableQuestions = questionRepository
                    .findBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                            exam.getSubject(),
                            rule.getDifficulty());

            if (availableQuestions.size() < rule.getQuestionCount()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Insufficient active questions for "
                                + rule.getDifficulty()
                                + ". Required: " + rule.getQuestionCount()
                                + ", available: " + availableQuestions.size());
            }

            configuredQuestionCount += rule.getQuestionCount();

            if (exam.getSelectionMode() == QuestionSelectionMode.FIXED) {

                List<Question> selectedQuestions = availableQuestions.stream()
                        .limit(rule.getQuestionCount())
                        .toList();

                allocatedMarks += selectedQuestions.stream()
                        .mapToDouble(Question::getMarks)
                        .sum();
            }
        }

        if (configuredQuestionCount <= 0) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "At least one question must be configured");
        }

        if (exam.getSelectionMode() == QuestionSelectionMode.ADAPTIVE) {

            Integer targetQuestionCount = exam.getAdaptiveQuestionCount();

            if (targetQuestionCount == null || targetQuestionCount <= 0) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Adaptive question count must be greater than zero");
            }

            if (configuredQuestionCount < targetQuestionCount) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Configured difficulty pools contain only "
                                + configuredQuestionCount
                                + " questions, but the adaptive examination requires "
                                + targetQuestionCount);
            }

            return;
        }

        if (Math.abs(allocatedMarks - exam.getTotalMarks()) > 0.0001) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Configured question marks total "
                            + allocatedMarks
                            + ", but examination total marks are "
                            + exam.getTotalMarks());
        }
    }

    private QuestionSelectionMode resolveSelectionMode(ExamRequest request) {

        return request.selectionMode() == null
                ? QuestionSelectionMode.FIXED
                : request.selectionMode();
    }

    private Exam getAuthorizedExam(
            Long examId,
            Authentication authentication) {

        Exam exam = examRepository.findById(examId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Examination not found"));

        boolean isAdmin = authentication.getAuthorities()
                .stream()
                .anyMatch(authority ->
                        authority.getAuthority().equals("ROLE_ADMIN"));

        boolean isOwner = exam.getCreatedBy().getEmail()
                .equalsIgnoreCase(authentication.getName());

        if (!isAdmin && !isOwner) {
            throw new AccessDeniedException(
                    "You are not allowed to manage this examination");
        }

        return exam;
    }

    @Transactional(readOnly = true)
    public List<ExamResponse> getMyExams(
            Authentication authentication) {

        AppUser creator = userRepository
                .findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"));

        return examRepository.findByCreatedById(creator.getId())
                .stream()
                .map(this::mapToExamResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ExamResponse> getAllExams(
            Authentication authentication) {

        boolean isAdmin = authentication.getAuthorities()
                .stream()
                .anyMatch(authority ->
                        authority.getAuthority().equals("ROLE_ADMIN"));

        if (!isAdmin) {
            throw new AccessDeniedException(
                    "Only administrators can view all examinations");
        }

        return examRepository.findAll()
                .stream()
                .map(this::mapToExamResponse)
                .toList();
    }

    private void validateExam(ExamRequest request) {

        if (request == null) {
            throw new IllegalArgumentException(
                    "Exam details are required");
        }

        if (request.title() == null || request.title().isBlank()) {
            throw new IllegalArgumentException(
                    "Exam title is required");
        }

        if (request.title().trim().length() > 150) {
            throw new IllegalArgumentException(
                    "Exam title cannot exceed 150 characters");
        }

        if (request.subject() == null || request.subject().isBlank()) {
            throw new IllegalArgumentException(
                    "Exam subject is required");
        }

        if (request.subject().trim().length() > 100) {
            throw new IllegalArgumentException(
                    "Exam subject cannot exceed 100 characters");
        }

        if (request.durationMinutes() <= 0) {
            throw new IllegalArgumentException(
                    "Exam duration must be greater than zero");
        }

        if (!Double.isFinite(request.totalMarks())
                || request.totalMarks() <= 0) {
            throw new IllegalArgumentException(
                    "Total marks must be a valid positive number");
        }

        if (request.startTime() == null || request.endTime() == null) {
            throw new IllegalArgumentException(
                    "Exam start time and end time are required");
        }

        if (!request.endTime().isAfter(request.startTime())) {
            throw new IllegalArgumentException(
                    "Exam end time must be after start time");
        }

        if (request.description() != null
                && request.description().length() > 5000) {
            throw new IllegalArgumentException(
                    "Exam description cannot exceed 5000 characters");
        }

        QuestionSelectionMode mode = resolveSelectionMode(request);

        if (mode == QuestionSelectionMode.ADAPTIVE) {

            if (request.adaptiveQuestionCount() == null
                    || request.adaptiveQuestionCount() <= 0) {
                throw new IllegalArgumentException(
                        "Adaptive question count must be greater than zero");
            }

        } else if (request.adaptiveQuestionCount() != null) {

            throw new IllegalArgumentException(
                    "Adaptive question count can only be set for adaptive examinations");
        }
    }

    private ExamResponse mapToExamResponse(Exam exam) {

        return new ExamResponse(
                exam.getId(),
                exam.getTitle(),
                exam.getDescription(),
                exam.getSubject(),
                exam.getDurationMinutes(),
                exam.getTotalMarks(),
                exam.getStartTime(),
                exam.getEndTime(),
                exam.getStatus(),
                exam.getSelectionMode(),
                exam.getAdaptiveQuestionCount(),
                exam.getCreatedBy().getEmail(),
                exam.getCreatedAt(),
                exam.getUpdatedAt());
    }
}
