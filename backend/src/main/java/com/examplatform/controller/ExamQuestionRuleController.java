
package com.examplatform.controller;

import com.examplatform.dto.exam.ExamQuestionRuleRequest;
import com.examplatform.dto.exam.ExamQuestionRuleResponse;
import com.examplatform.service.ExamQuestionRuleService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/exams/{examId}/question-rules")
public class ExamQuestionRuleController {

    private final ExamQuestionRuleService ruleService;

    public ExamQuestionRuleController(
            ExamQuestionRuleService ruleService) {
        this.ruleService = ruleService;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<List<ExamQuestionRuleResponse>> configureRules(
            @PathVariable Long examId,
            @RequestBody List<ExamQuestionRuleRequest> requests,
            Authentication authentication) {

        List<ExamQuestionRuleResponse> response =
                ruleService.configureRules(
                        examId,
                        requests,
                        authentication
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
    public ResponseEntity<List<ExamQuestionRuleResponse>> getRules(
            @PathVariable Long examId,
            Authentication authentication) {

        return ResponseEntity.ok(
                ruleService.getRules(examId, authentication)
        );
    }
}
