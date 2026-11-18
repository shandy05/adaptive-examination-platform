
package com.examplatform.controller;

import com.examplatform.dto.analytics.DifficultyPerformanceResponse;
import com.examplatform.dto.analytics.ExamAnalyticsResponse;
import com.examplatform.dto.analytics.QuestionAccuracyResponse;
import com.examplatform.dto.analytics.StudentPerformanceResponse;
import com.examplatform.service.analytics.AnalyticsService;

import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/analytics")
@PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
public class AnalyticsController {

    private final AnalyticsService analyticsService;

    public AnalyticsController(AnalyticsService analyticsService) {
        this.analyticsService = analyticsService;
    }

    @GetMapping("/exams/{examId}/overview")
    public ExamAnalyticsResponse getExamOverview(
            @PathVariable Long examId,
            @RequestParam(defaultValue = "40.0") double passPercentage,
            Authentication authentication) {

        return analyticsService.getExamOverview(
                examId,
                passPercentage,
                authentication);
    }

    @GetMapping("/exams/{examId}/students")
    public List<StudentPerformanceResponse> getStudentPerformance(
            @PathVariable Long examId,
            @RequestParam(defaultValue = "40.0") double passPercentage,
            Authentication authentication) {

        return analyticsService.getStudentPerformance(
                examId,
                passPercentage,
                authentication);
    }

    @GetMapping("/exams/{examId}/questions")
    public List<QuestionAccuracyResponse> getQuestionAccuracy(
            @PathVariable Long examId,
            Authentication authentication) {

        return analyticsService.getQuestionAccuracy(
                examId,
                authentication);
    }

    @GetMapping("/exams/{examId}/difficulty")
    public List<DifficultyPerformanceResponse> getDifficultyPerformance(
            @PathVariable Long examId,
            Authentication authentication) {

        return analyticsService.getDifficultyPerformance(
                examId,
                authentication);
    }
}
