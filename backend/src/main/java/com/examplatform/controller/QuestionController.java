
package com.examplatform.controller;

import com.examplatform.dto.question.QuestionRequest;
import com.examplatform.dto.question.QuestionResponse;
import com.examplatform.dto.question.StudentQuestionResponse;
import com.examplatform.enums.Difficulty;
import com.examplatform.service.QuestionService;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;

import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/questions")
public class QuestionController {

    private final QuestionService questionService;

    public QuestionController(QuestionService questionService) {
        this.questionService = questionService;
    }

    // Create question - ADMIN and TEACHER
    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<?> createQuestion(
            @RequestBody QuestionRequest request,
            Authentication authentication) {

        try {
            QuestionResponse response = questionService.createQuestion(request, authentication);

            return ResponseEntity.status(HttpStatus.CREATED).body(response);

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", exception.getMessage()));
        }
    }

    // Search and filter questions with pagination
    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<Page<QuestionResponse>> searchQuestions(

            @RequestParam(required = false) String subject,
            @RequestParam(required = false) String topic,
            @RequestParam(required = false) Difficulty difficulty,
            @RequestParam(required = false) Boolean active,

            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,

            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String direction) {

        if (page < 0 || size < 1 || size > 100) {
            throw new IllegalArgumentException(
                    "Page must be non-negative and size must be between 1 and 100");
        }

        List<String> allowedSortFields = List.of("id", "createdAt", "subject", "difficulty", "marks");

        if (!allowedSortFields.contains(sortBy)) {
            throw new IllegalArgumentException("Invalid sort field");
        }

        Sort.Direction sortDirection = Sort.Direction.fromString(direction);

        Pageable pageable = PageRequest.of(
                page,
                size,
                Sort.by(sortDirection, sortBy));

        Page<QuestionResponse> result = questionService.searchQuestions(
                subject,
                topic,
                difficulty,
                active,
                pageable);

        return ResponseEntity.ok(result);
    }

    // Get all questions - ADMIN and TEACHER
    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<List<QuestionResponse>> getAllQuestions() {

        return ResponseEntity.ok(questionService.getAllQuestions());
    }

    // Get one question - ADMIN and TEACHER
    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<?> getQuestionById(@PathVariable Long id) {

        try {
            return ResponseEntity.ok(questionService.getQuestionById(id));

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", exception.getMessage()));
        }
    }

    // Update question - ADMIN and TEACHER
    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<?> updateQuestion(
            @PathVariable Long id,
            @RequestBody QuestionRequest request,
            Authentication authentication) {

        try {
            QuestionResponse response = questionService.updateQuestion(id, request, authentication);

            return ResponseEntity.ok(response);

        } catch (AccessDeniedException exception) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", exception.getMessage()));

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", exception.getMessage()));
        }
    }

    // Soft-delete question - ADMIN and TEACHER
    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<?> deleteQuestion(
            @PathVariable Long id,
            Authentication authentication) {

        try {
            questionService.deleteQuestion(id, authentication);

            return ResponseEntity.ok(
                    Map.of("message", "Question deactivated successfully"));

        } catch (AccessDeniedException exception) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", exception.getMessage()));

        } catch (IllegalArgumentException exception) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", exception.getMessage()));
        }
    }

    // Get active questions without correct answers
    @GetMapping("/student")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER', 'STUDENT')")
    public ResponseEntity<List<StudentQuestionResponse>> getStudentQuestions() {

        return ResponseEntity.ok(questionService.getStudentQuestions());
    }
}
