
package com.examplatform.controller;

import com.examplatform.dto.exam.ExamRequest;
import com.examplatform.dto.exam.ExamResponse;
import com.examplatform.service.ExamService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/exams")
public class ExamController {

        private final ExamService examService;

        public ExamController(ExamService examService) {
                this.examService = examService;
        }

        @PostMapping
        @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
        public ResponseEntity<ExamResponse> createExam(
                        @RequestBody ExamRequest request,
                        Authentication authentication) {

                ExamResponse response = examService.createExam(
                                request,
                                authentication);

                return ResponseEntity
                                .status(HttpStatus.CREATED)
                                .body(response);
        }

        @PutMapping("/{examId}")
        @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
        public ResponseEntity<ExamResponse> updateExam(
                        @PathVariable Long examId,
                        @RequestBody ExamRequest request,
                        Authentication authentication) {

                return ResponseEntity.ok(
                                examService.updateExam(
                                                examId,
                                                request,
                                                authentication));
        }

        @PostMapping("/{examId}/schedule")
        @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
        public ResponseEntity<ExamResponse> scheduleExam(
                        @PathVariable Long examId,
                        Authentication authentication) {

                return ResponseEntity.ok(
                                examService.scheduleExam(
                                                examId,
                                                authentication));
        }

        @GetMapping("/my")
        @PreAuthorize("hasAnyRole('ADMIN', 'TEACHER')")
        public ResponseEntity<List<ExamResponse>> getMyExams(
                        Authentication authentication) {

                return ResponseEntity.ok(
                                examService.getMyExams(authentication));
        }

        @GetMapping
        @PreAuthorize("hasRole('ADMIN')")
        public ResponseEntity<List<ExamResponse>> getAllExams(
                        Authentication authentication) {

                return ResponseEntity.ok(
                                examService.getAllExams(authentication));
        }
}
