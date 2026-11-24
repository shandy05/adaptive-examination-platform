
package com.examplatform.controller;

import com.examplatform.dto.attempt.AttemptQuestionResponse;
import com.examplatform.dto.attempt.AttemptResponse;
import com.examplatform.dto.attempt.AttemptResultResponse;
import com.examplatform.dto.attempt.StudentAttemptSummaryResponse;
import com.examplatform.dto.attempt.SubmitAnswerRequest;
import com.examplatform.dto.attempt.SubmitAnswerResponse;

import com.examplatform.service.AdaptiveQuestionSelectionService;
import com.examplatform.service.ExamAnswerService;
import com.examplatform.service.ExamAttemptService;
import com.examplatform.service.StudentAttemptResultService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/student")
public class ExamAttemptController {

        private final ExamAttemptService examAttemptService;
        private final ExamAnswerService examAnswerService;
        private final AdaptiveQuestionSelectionService adaptiveQuestionSelectionService;
        private final StudentAttemptResultService studentAttemptResultService;

        public ExamAttemptController(
                        ExamAttemptService examAttemptService,
                        ExamAnswerService examAnswerService,
                        AdaptiveQuestionSelectionService adaptiveQuestionSelectionService,
                        StudentAttemptResultService studentAttemptResultService) {

                this.examAttemptService = examAttemptService;
                this.examAnswerService = examAnswerService;
                this.adaptiveQuestionSelectionService = adaptiveQuestionSelectionService;
                this.studentAttemptResultService = studentAttemptResultService;
        }

        // Start or resume an examination attempt.
        @PostMapping("/exams/{examId}/attempts")
        @PreAuthorize("hasRole('STUDENT')")
        public ResponseEntity<AttemptResponse> startAttempt(
                        @PathVariable Long examId,
                        Authentication authentication) {

                AttemptResponse response = examAttemptService.startAttemptResponse(
                                examId,
                                authentication.getName());

                return ResponseEntity
                                .status(HttpStatus.CREATED)
                                .body(response);
        }

        // NEW: Retrieve all examination attempts
        // belonging to the authenticated student.
        @GetMapping("/attempts")
        @PreAuthorize("hasRole('STUDENT')")
        public ResponseEntity<List<StudentAttemptSummaryResponse>> getMyAttempts(
                        Authentication authentication) {

                List<StudentAttemptSummaryResponse> attempts = studentAttemptResultService.getMyAttempts(
                                authentication.getName());

                return ResponseEntity.ok(attempts);
        }

        // Retrieve one existing examination attempt.
        @GetMapping("/attempts/{attemptId}")
        @PreAuthorize("hasRole('STUDENT')")
        public ResponseEntity<AttemptResponse> getAttempt(
                        @PathVariable Long attemptId,
                        Authentication authentication) {

                AttemptResponse response = examAttemptService.getAttemptResponse(
                                attemptId,
                                authentication.getName());

                return ResponseEntity.ok(response);
        }

        // Save or update an answer.
        @PostMapping("/attempts/{attemptId}/answers")
        @PreAuthorize("hasRole('STUDENT')")
        public ResponseEntity<SubmitAnswerResponse> saveAnswer(
                        @PathVariable Long attemptId,
                        @Valid @RequestBody SubmitAnswerRequest request,
                        Authentication authentication) {

                SubmitAnswerResponse response = examAnswerService.saveAnswer(
                                attemptId,
                                request,
                                authentication.getName());

                return ResponseEntity.ok(response);
        }

        // Generate the next adaptive question.
        @PostMapping("/attempts/{attemptId}/next-question")
        @PreAuthorize("hasRole('STUDENT')")
        public ResponseEntity<AttemptQuestionResponse> getNextQuestion(
                        @PathVariable Long attemptId,
                        Authentication authentication) {

                AttemptQuestionResponse response = adaptiveQuestionSelectionService.getNextQuestion(
                                attemptId,
                                authentication.getName());

                if (response == null) {
                        return ResponseEntity.noContent().build();
                }

                return ResponseEntity.ok(response);
        }

        // Submit and evaluate an examination.
        @PostMapping("/attempts/{attemptId}/submit")
        @PreAuthorize("hasRole('STUDENT')")
        public ResponseEntity<AttemptResultResponse> submitAttempt(
                        @PathVariable Long attemptId,
                        Authentication authentication) {

                AttemptResultResponse response = examAnswerService.submitAttempt(
                                attemptId,
                                authentication.getName());

                return ResponseEntity.ok(response);
        }

        // Retrieve one completed examination result.
        @GetMapping("/attempts/{attemptId}/result")
        @PreAuthorize("hasRole('STUDENT')")
        public ResponseEntity<AttemptResultResponse> getAttemptResult(
                        @PathVariable Long attemptId,
                        Authentication authentication) {

                AttemptResultResponse response = studentAttemptResultService.getResult(
                                attemptId,
                                authentication.getName());

                return ResponseEntity.ok(response);
        }

        // Retrieve all completed examination results.
        @GetMapping("/results")
        @PreAuthorize("hasRole('STUDENT')")
        public ResponseEntity<List<AttemptResultResponse>> getMyResults(
                        Authentication authentication) {

                List<AttemptResultResponse> results = studentAttemptResultService.getMyResults(
                                authentication.getName());

                return ResponseEntity.ok(results);
        }
}
