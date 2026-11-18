
package com.examplatform.service;

import com.examplatform.dto.attempt.AttemptResultResponse;
import com.examplatform.dto.attempt.SubmitAnswerRequest;
import com.examplatform.dto.attempt.SubmitAnswerResponse;
import com.examplatform.dto.notification.ExamSubmissionNotification;
import com.examplatform.entity.AppUser;
import com.examplatform.entity.ExamAttempt;
import com.examplatform.entity.ExamAttemptQuestion;
import com.examplatform.entity.QuestionOption;
import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.event.ExamSubmissionEvent;
import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.repository.UserRepository;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

@Service
public class ExamAnswerService {

        private final ExamAttemptRepository attemptRepository;
        private final UserRepository userRepository;
        private final ApplicationEventPublisher eventPublisher;

        public ExamAnswerService(
                        ExamAttemptRepository attemptRepository,
                        UserRepository userRepository,
                        ApplicationEventPublisher eventPublisher) {

                this.attemptRepository = attemptRepository;
                this.userRepository = userRepository;
                this.eventPublisher = eventPublisher;
        }

        @Transactional
        public SubmitAnswerResponse saveAnswer(
                        Long attemptId,
                        SubmitAnswerRequest request,
                        String studentEmail) {

                AppUser student = userRepository
                                .findByEmailIgnoreCase(studentEmail)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Student account not found"));

                ExamAttempt attempt = attemptRepository
                                .findByIdAndStudentIdForUpdate(
                                                attemptId,
                                                student.getId())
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

                ExamAttemptQuestion allocatedQuestion = attempt.getAllocatedQuestions()
                                .stream()
                                .filter(item -> item.getQuestion().getId()
                                                .equals(request.questionId()))
                                .findFirst()
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "This question is not part of your attempt"));

                QuestionOption selectedOption = allocatedQuestion.getQuestion()
                                .getOptions()
                                .stream()
                                .filter(option -> option.getId()
                                                .equals(request.selectedOptionId()))
                                .findFirst()
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.BAD_REQUEST,
                                                "Selected option does not belong to this question"));

                allocatedQuestion.setSelectedOption(selectedOption);

                return new SubmitAnswerResponse(
                                attempt.getId(),
                                request.questionId(),
                                selectedOption.getId(),
                                "Answer saved successfully");
        }

        @Transactional
        public AttemptResultResponse submitAttempt(
                        Long attemptId,
                        String studentEmail) {

                AppUser student = userRepository
                                .findByEmailIgnoreCase(studentEmail)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Student account not found"));

                ExamAttempt attempt = attemptRepository
                                .findByIdAndStudentIdForUpdate(
                                                attemptId,
                                                student.getId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Examination attempt not found"));

                if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "This examination attempt has already been submitted or expired");
                }

                LocalDateTime now = LocalDateTime.now();

                boolean deadlinePassed = !now.isBefore(attempt.getDeadlineAt());

                return evaluateAttempt(attempt, now, deadlinePassed);
        }

        @Transactional
        public AttemptResultResponse expireAttempt(ExamAttempt attempt) {

                ExamAttempt lockedAttempt = attemptRepository
                                .findByIdAndStudentIdForUpdate(
                                                attempt.getId(),
                                                attempt.getStudent().getId())
                                .orElse(null);

                if (lockedAttempt == null) {
                        return null;
                }

                if (lockedAttempt.getStatus() != AttemptStatus.IN_PROGRESS) {
                        return null;
                }

                LocalDateTime now = LocalDateTime.now();

                if (now.isBefore(lockedAttempt.getDeadlineAt())) {
                        return null;
                }

                return evaluateAttempt(lockedAttempt, now, true);
        }

        private AttemptResultResponse evaluateAttempt(
                        ExamAttempt attempt,
                        LocalDateTime now,
                        boolean expired) {

                double score = 0.0;
                double deliveredMarks = 0.0;

                boolean adaptive = attempt.getExam().getSelectionMode() == QuestionSelectionMode.ADAPTIVE;

                for (ExamAttemptQuestion allocatedQuestion : attempt.getAllocatedQuestions()) {

                        QuestionOption selectedOption = allocatedQuestion.getSelectedOption();

                        if (adaptive || (selectedOption != null
                                        && selectedOption.isCorrect())) {

                                double questionMarks = allocatedQuestion.getQuestion().getMarks();

                                if (adaptive) {
                                        deliveredMarks += questionMarks;
                                }

                                if (selectedOption != null && selectedOption.isCorrect()) {
                                        score += questionMarks;
                                }
                        }
                }

                double totalMarks = adaptive
                                ? deliveredMarks
                                : attempt.getExam().getTotalMarks();

                double percentage = totalMarks > 0
                                ? (score / totalMarks) * 100.0
                                : 0.0;

                attempt.setScore(score);
                attempt.setSubmittedAt(now);

                attempt.setStatus(
                                expired
                                                ? AttemptStatus.EXPIRED
                                                : AttemptStatus.SUBMITTED);

                attemptRepository.save(attempt);

                if (!expired) {
                        ExamSubmissionNotification notification = new ExamSubmissionNotification(
                                        attempt.getExam().getId(),
                                        attempt.getExam().getTitle(),
                                        attempt.getId(),
                                        attempt.getStudent().getId(),
                                        attempt.getStudent().getFullName(),
                                        score,
                                        now,
                                        "EXAM_SUBMITTED",
                                        "A student has submitted the examination.");

                        eventPublisher.publishEvent(
                                        new ExamSubmissionEvent(notification));
                }

                String message = expired
                                ? "Examination deadline passed. Saved answers were evaluated."
                                : "Examination submitted and evaluated successfully.";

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
