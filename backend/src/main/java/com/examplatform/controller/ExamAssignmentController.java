
package com.examplatform.controller;

import com.examplatform.dto.assignment.ExamAssignmentRequest;
import com.examplatform.dto.assignment.ExamAssignmentResponse;
import com.examplatform.service.ExamAssignmentService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class ExamAssignmentController {

    private final ExamAssignmentService assignmentService;

    public ExamAssignmentController(
            ExamAssignmentService assignmentService) {
        this.assignmentService = assignmentService;
    }

    @PostMapping("/api/exams/{examId}/assignments")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    @ResponseStatus(HttpStatus.CREATED)
    public ExamAssignmentResponse assignExam(
            @PathVariable Long examId,
            @Valid @RequestBody ExamAssignmentRequest request,
            Authentication authentication) {

        return assignmentService.assignExam(
                examId,
                request,
                authentication);
    }

    @GetMapping("/api/exams/{examId}/assignments")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public List<ExamAssignmentResponse> getExamAssignments(
            @PathVariable Long examId,
            Authentication authentication) {

        return assignmentService.getExamAssignments(
                examId,
                authentication);
    }

    @GetMapping("/api/student/assignments")
    @PreAuthorize("hasRole('STUDENT')")
    public List<ExamAssignmentResponse> getMyAssignments(
            Authentication authentication) {

        return assignmentService.getMyAssignments(authentication);
    }

    @DeleteMapping("/api/exams/{examId}/assignments/{assignmentId}")
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ExamAssignmentResponse revokeAssignment(
            @PathVariable Long examId,
            @PathVariable Long assignmentId,
            Authentication authentication) {

        return assignmentService.revokeAssignment(
                examId,
                assignmentId,
                authentication);
    }
}
