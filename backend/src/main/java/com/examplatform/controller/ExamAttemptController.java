
package com.examplatform.controller;

import com.examplatform.dto.attempt.AttemptQuestionResponse;
import com.examplatform.dto.attempt.AttemptResponse;
import com.examplatform.dto.attempt.AttemptResultResponse;
import com.examplatform.dto.attempt.SubmitAnswerRequest;
import com.examplatform.dto.attempt.SubmitAnswerResponse;
import com.examplatform.service.AdaptiveQuestionSelectionService;
import com.examplatform.service.ExamAnswerService;
import com.examplatform.service.ExamAttemptService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/student")
public class ExamAttemptController {

        private final ExamAttemptService examAttemptService;
        private final ExamAnswerService examAnswerService;
        private final AdaptiveQuestionSelectionService adaptiveQuestionSelectionService;

        public ExamAttemptController(
                        ExamAttemptService examAttemptService,
                        ExamAnswerService examAnswerService,
                        AdaptiveQuestionSelectionService adaptiveQuestionSelectionService) {

                this.examAttemptService = examAttemptService;
                this.examAnswerService = examAnswerService;
                this.adaptiveQuestionSelectionService = adaptiveQuestionSelectionService;
        }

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
}
