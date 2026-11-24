
package com.examplatform.service;

import com.examplatform.dto.attempt.AttemptResultResponse;
import com.examplatform.dto.attempt.StudentAttemptSummaryResponse;

import com.examplatform.entity.AppUser;
import com.examplatform.entity.ExamAttempt;

import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.enums.Role;

import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

@Service
public class StudentAttemptResultService {

        private final ExamAttemptService examAttemptService;
        private final ExamAttemptRepository attemptRepository;
        private final UserRepository userRepository;

        public StudentAttemptResultService(
                        ExamAttemptService examAttemptService,
                        ExamAttemptRepository attemptRepository,
                        UserRepository userRepository) {

                this.examAttemptService = examAttemptService;
                this.attemptRepository = attemptRepository;
                this.userRepository = userRepository;
        }

        // Retrieve one completed examination result.
        @Transactional(readOnly = true)
        public AttemptResultResponse getResult(
                        Long attemptId,
                        String studentEmail) {

                ExamAttempt attempt = examAttemptService.getAttempt(
                                attemptId,
                                studentEmail);

                if (!isCompleted(attempt)) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Examination result is not available until the attempt is completed");
                }

                return mapToResult(attempt);
        }

        // Retrieve completed examination results.
        @Transactional(readOnly = true)
        public List<AttemptResultResponse> getMyResults(
                        String studentEmail) {

                AppUser student = getAuthenticatedStudent(
                                studentEmail);

                return attemptRepository
                                .findByStudentId(student.getId())
                                .stream()
                                .filter(this::isCompleted)
                                .sorted(
                                                Comparator.comparing(
                                                                this::getResultDate).reversed())
                                .map(this::mapToResult)
                                .toList();
        }

        // NEW: Retrieve all examination attempts
        // belonging to the authenticated student.
        @Transactional(readOnly = true)
        public List<StudentAttemptSummaryResponse> getMyAttempts(
                        String studentEmail) {

                AppUser student = getAuthenticatedStudent(
                                studentEmail);

                LocalDateTime now = LocalDateTime.now();

                return attemptRepository
                                .findByStudentId(student.getId())
                                .stream()
                                .sorted(
                                                Comparator.comparing(
                                                                ExamAttempt::getStartedAt).reversed())
                                .map(attempt -> mapToAttemptSummary(
                                                attempt,
                                                now))
                                .toList();
        }

        private AppUser getAuthenticatedStudent(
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

                return student;
        }

        // NEW: Convert an attempt into dashboard data.
        private StudentAttemptSummaryResponse mapToAttemptSummary(
                        ExamAttempt attempt,
                        LocalDateTime now) {

                int questionsLoaded = attempt.getAllocatedQuestions().size();

                long answersSaved = attempt.getAllocatedQuestions()
                                .stream()
                                .filter(question -> question.getSelectedOption() != null)
                                .count();

                boolean resumable = attempt.getStatus() == AttemptStatus.IN_PROGRESS
                                && attempt.getDeadlineAt() != null
                                && now.isBefore(attempt.getDeadlineAt());

                return new StudentAttemptSummaryResponse(
                                attempt.getId(),
                                attempt.getExam().getId(),
                                attempt.getExam().getTitle(),
                                attempt.getExam().getSelectionMode(),
                                attempt.getStatus(),
                                attempt.getStartedAt(),
                                attempt.getDeadlineAt(),
                                attempt.getSubmittedAt(),
                                questionsLoaded,
                                answersSaved,
                                resumable);
        }

        private boolean isCompleted(
                        ExamAttempt attempt) {

                return attempt.getStatus() == AttemptStatus.SUBMITTED
                                || attempt.getStatus() == AttemptStatus.EXPIRED;
        }

        private LocalDateTime getResultDate(
                        ExamAttempt attempt) {

                if (attempt.getSubmittedAt() != null) {
                        return attempt.getSubmittedAt();
                }

                return attempt.getStartedAt();
        }

        // Shared mapping for completed examination results.
        private AttemptResultResponse mapToResult(
                        ExamAttempt attempt) {

                double totalMarks;

                if (attempt.getExam().getSelectionMode() == QuestionSelectionMode.ADAPTIVE) {

                        totalMarks = attempt.getAllocatedQuestions()
                                        .stream()
                                        .mapToDouble(
                                                        item -> item.getQuestion().getMarks())
                                        .sum();

                } else {

                        totalMarks = attempt.getExam().getTotalMarks();
                }

                double score = attempt.getScore();

                double percentage = totalMarks > 0
                                ? (score / totalMarks) * 100.0
                                : 0.0;

                String message = attempt.getStatus() == AttemptStatus.EXPIRED
                                ? "The examination attempt has expired."
                                : "Examination result retrieved successfully.";

                return new AttemptResultResponse(
                                attempt.getId(),
                                attempt.getExam().getId(),
                                attempt.getExam().getTitle(),
                                attempt.getStatus(),
                                score,
                                totalMarks,
                                percentage,
                                attempt.getStartedAt(),
                                attempt.getSubmittedAt(),
                                message);
        }
}
