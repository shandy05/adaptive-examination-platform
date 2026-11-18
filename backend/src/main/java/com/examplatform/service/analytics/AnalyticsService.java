
package com.examplatform.service.analytics;

import com.examplatform.dto.analytics.DifficultyPerformanceResponse;
import com.examplatform.dto.analytics.ExamAnalyticsResponse;
import com.examplatform.dto.analytics.QuestionAccuracyResponse;
import com.examplatform.dto.analytics.StudentPerformanceResponse;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamAttempt;
import com.examplatform.entity.ExamAttemptQuestion;
import com.examplatform.entity.Question;
import com.examplatform.entity.QuestionOption;
import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.Difficulty;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.repository.ExamAssignmentRepository;
import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.repository.ExamRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class AnalyticsService {

    private final ExamRepository examRepository;
    private final ExamAttemptRepository examAttemptRepository;
    private final ExamAssignmentRepository examAssignmentRepository;

    public AnalyticsService(
            ExamRepository examRepository,
            ExamAttemptRepository examAttemptRepository,
            ExamAssignmentRepository examAssignmentRepository) {

        this.examRepository = examRepository;
        this.examAttemptRepository = examAttemptRepository;
        this.examAssignmentRepository = examAssignmentRepository;
    }

    public ExamAnalyticsResponse getExamOverview(
            Long examId,
            double passPercentage,
            Authentication authentication) {

        validatePassPercentage(passPercentage);

        Exam exam = getAuthorizedExam(examId, authentication);
        List<ExamAttempt> attempts = examAttemptRepository.findByExamId(examId);

        long assignedStudents = examAssignmentRepository.countByExamIdAndActiveTrue(examId);

        long submittedAttempts = attempts.stream()
                .filter(a -> a.getStatus() == AttemptStatus.SUBMITTED)
                .count();

        long expiredAttempts = attempts.stream()
                .filter(a -> a.getStatus() == AttemptStatus.EXPIRED)
                .count();

        long inProgressAttempts = attempts.stream()
                .filter(a -> a.getStatus() == AttemptStatus.IN_PROGRESS)
                .count();

        List<ExamAttempt> evaluatedAttempts = attempts.stream()
                .filter(this::isEvaluated)
                .toList();

        long completedAttempts = submittedAttempts + expiredAttempts;

        long passedAttempts = evaluatedAttempts.stream()
                .filter(a -> getPercentage(a) >= passPercentage)
                .count();

        long failedAttempts = evaluatedAttempts.size() - passedAttempts;

        Set<Long> participatingStudents = new HashSet<>();

        for (ExamAttempt attempt : attempts) {
            participatingStudents.add(attempt.getStudent().getId());
        }

        double participationRate = calculateRate(
                participatingStudents.size(),
                assignedStudents);

        double completionRate = calculateRate(
                completedAttempts,
                attempts.size());

        double averageScore = 0.0;
        double averagePercentage = 0.0;
        double highestScore = 0.0;
        double lowestScore = 0.0;

        if (!evaluatedAttempts.isEmpty()) {

            averageScore = evaluatedAttempts.stream()
                    .mapToDouble(ExamAttempt::getScore)
                    .average()
                    .orElse(0.0);

            averagePercentage = evaluatedAttempts.stream()
                    .mapToDouble(this::getPercentage)
                    .average()
                    .orElse(0.0);

            highestScore = evaluatedAttempts.stream()
                    .mapToDouble(ExamAttempt::getScore)
                    .max()
                    .orElse(0.0);

            lowestScore = evaluatedAttempts.stream()
                    .mapToDouble(ExamAttempt::getScore)
                    .min()
                    .orElse(0.0);
        }

        return new ExamAnalyticsResponse(
                exam.getId(),
                exam.getTitle(),
                exam.getSubject(),
                exam.getTotalMarks(),
                passPercentage,
                assignedStudents,
                attempts.size(),
                completedAttempts,
                submittedAttempts,
                expiredAttempts,
                inProgressAttempts,
                passedAttempts,
                failedAttempts,
                participationRate,
                completionRate,
                averageScore,
                averagePercentage,
                highestScore,
                lowestScore);
    }

    public List<StudentPerformanceResponse> getStudentPerformance(
            Long examId,
            double passPercentage,
            Authentication authentication) {

        validatePassPercentage(passPercentage);

        getAuthorizedExam(examId, authentication);

        List<ExamAttempt> attempts = examAttemptRepository.findByExamId(examId);

        return attempts.stream()
                .sorted(Comparator.comparing(
                        ExamAttempt::getStartedAt,
                        Comparator.nullsLast(Comparator.naturalOrder())))
                .map(attempt -> {

                    double totalMarks = getAttemptTotalMarks(attempt);
                    double percentage = getPercentage(attempt);

                    return new StudentPerformanceResponse(
                            attempt.getStudent().getId(),
                            attempt.getStudent().getFullName(),
                            attempt.getStudent().getEmail(),
                            attempt.getId(),
                            attempt.getStatus(),
                            attempt.getScore(),
                            totalMarks,
                            percentage,
                            isEvaluated(attempt)
                                    && percentage >= passPercentage,
                            attempt.getStartedAt(),
                            attempt.getSubmittedAt());
                })
                .toList();
    }

    public List<QuestionAccuracyResponse> getQuestionAccuracy(
            Long examId,
            Authentication authentication) {

        getAuthorizedExam(examId, authentication);

        List<ExamAttempt> attempts = examAttemptRepository.findByExamId(examId);

        Map<Long, QuestionAccuracyAccumulator> questionStats = new LinkedHashMap<>();

        for (ExamAttempt attempt : attempts) {

            for (ExamAttemptQuestion allocated : attempt.getAllocatedQuestions()) {

                Question question = allocated.getQuestion();

                QuestionAccuracyAccumulator stats = questionStats.computeIfAbsent(
                        question.getId(),
                        id -> new QuestionAccuracyAccumulator(question));

                stats.timesPresented++;

                QuestionOption selectedOption = allocated.getSelectedOption();

                if (selectedOption != null) {

                    stats.timesAnswered++;

                    if (selectedOption.isCorrect()) {
                        stats.correctAnswers++;
                    } else {
                        stats.incorrectAnswers++;
                    }
                }
            }
        }

        List<QuestionAccuracyResponse> responses = new ArrayList<>();

        for (QuestionAccuracyAccumulator stats : questionStats.values()) {

            responses.add(new QuestionAccuracyResponse(
                    stats.question.getId(),
                    stats.question.getQuestionText(),
                    stats.question.getSubject(),
                    stats.question.getTopic(),
                    stats.question.getDifficulty(),
                    stats.timesPresented,
                    stats.timesAnswered,
                    stats.correctAnswers,
                    stats.incorrectAnswers,
                    calculateRate(
                            stats.correctAnswers,
                            stats.timesAnswered)));
        }

        return responses;
    }

    public List<DifficultyPerformanceResponse> getDifficultyPerformance(
            Long examId,
            Authentication authentication) {

        getAuthorizedExam(examId, authentication);

        List<ExamAttempt> attempts = examAttemptRepository.findByExamId(examId);

        Map<Difficulty, DifficultyAccumulator> difficultyStats = new EnumMap<>(Difficulty.class);

        for (Difficulty difficulty : Difficulty.values()) {
            difficultyStats.put(
                    difficulty,
                    new DifficultyAccumulator());
        }

        for (ExamAttempt attempt : attempts) {

            for (ExamAttemptQuestion allocated : attempt.getAllocatedQuestions()) {

                Question question = allocated.getQuestion();

                DifficultyAccumulator stats = difficultyStats.get(question.getDifficulty());

                stats.totalQuestions++;

                stats.totalPossibleMarks += question.getMarks();

                QuestionOption selectedOption = allocated.getSelectedOption();

                if (selectedOption != null) {

                    stats.answeredQuestions++;

                    if (selectedOption.isCorrect()) {

                        stats.correctAnswers++;
                        stats.marksEarned += question.getMarks();

                    } else {
                        stats.incorrectAnswers++;
                    }
                }
            }
        }

        List<DifficultyPerformanceResponse> responses = new ArrayList<>();

        for (Difficulty difficulty : Difficulty.values()) {

            DifficultyAccumulator stats = difficultyStats.get(difficulty);

            responses.add(new DifficultyPerformanceResponse(
                    difficulty,
                    stats.totalQuestions,
                    stats.answeredQuestions,
                    stats.correctAnswers,
                    stats.incorrectAnswers,
                    calculateRate(
                            stats.correctAnswers,
                            stats.answeredQuestions),
                    stats.marksEarned,
                    stats.totalPossibleMarks));
        }

        return responses;
    }

    private Exam getAuthorizedExam(
            Long examId,
            Authentication authentication) {

        Exam exam = examRepository.findById(examId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Examination not found"));

        if (authentication == null
                || !authentication.isAuthenticated()) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication is required");
        }

        boolean isAdmin = authentication.getAuthorities()
                .stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));

        if (isAdmin) {
            return exam;
        }

        boolean isTeacher = authentication.getAuthorities()
                .stream()
                .anyMatch(authority -> "ROLE_TEACHER".equals(authority.getAuthority()));

        if (!isTeacher
                || exam.getCreatedBy() == null
                || !exam.getCreatedBy().getEmail()
                        .equalsIgnoreCase(authentication.getName())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not authorized to view this examination's analytics");
        }

        return exam;
    }

    private double getAttemptTotalMarks(ExamAttempt attempt) {

        if (attempt.getExam().getSelectionMode() == QuestionSelectionMode.ADAPTIVE) {

            return attempt.getAllocatedQuestions()
                    .stream()
                    .mapToDouble(
                            allocated -> allocated.getQuestion().getMarks())
                    .sum();
        }

        return attempt.getExam().getTotalMarks();
    }

    private double getPercentage(ExamAttempt attempt) {

        double totalMarks = getAttemptTotalMarks(attempt);

        if (totalMarks <= 0.0) {
            return 0.0;
        }

        return (attempt.getScore() / totalMarks) * 100.0;
    }

    private boolean isEvaluated(ExamAttempt attempt) {

        return attempt.getStatus() == AttemptStatus.SUBMITTED
                || attempt.getStatus() == AttemptStatus.EXPIRED;
    }

    private double calculateRate(long numerator, long denominator) {

        if (denominator <= 0) {
            return 0.0;
        }

        return ((double) numerator / denominator) * 100.0;
    }

    private void validatePassPercentage(double passPercentage) {

        if (!Double.isFinite(passPercentage)
                || passPercentage < 0.0
                || passPercentage > 100.0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Pass percentage must be between 0 and 100");
        }
    }

    private static class QuestionAccuracyAccumulator {

        private final Question question;

        private long timesPresented;
        private long timesAnswered;
        private long correctAnswers;
        private long incorrectAnswers;

        private QuestionAccuracyAccumulator(Question question) {
            this.question = question;
        }
    }

    private static class DifficultyAccumulator {

        private long totalQuestions;
        private long answeredQuestions;
        private long correctAnswers;
        private long incorrectAnswers;

        private double marksEarned;
        private double totalPossibleMarks;
    }
}
