
package com.examplatform.websocket;

import com.examplatform.enums.Role;
import com.examplatform.repository.ExamAssignmentRepository;
import com.examplatform.repository.ExamRepository;

import org.springframework.stereotype.Service;

@Service
public class ExamWebSocketAuthorizationService {

    private final ExamRepository examRepository;
    private final ExamAssignmentRepository examAssignmentRepository;

    public ExamWebSocketAuthorizationService(
            ExamRepository examRepository,
            ExamAssignmentRepository examAssignmentRepository) {

        this.examRepository = examRepository;
        this.examAssignmentRepository = examAssignmentRepository;
    }

    public boolean canAccessExam(
            Long userId,
            String role,
            Long examId) {

        if (userId == null || userId <= 0
                || role == null || examId == null || examId <= 0) {

            return false;
        }

        Role userRole;

        try {
            userRole = Role.valueOf(role);
        } catch (IllegalArgumentException exception) {
            return false;
        }

        return switch (userRole) {

            case ADMIN ->
                examRepository.existsById(examId);

            case TEACHER ->
                examRepository.existsByIdAndCreatedById(
                        examId,
                        userId);

            case STUDENT ->
                examAssignmentRepository
                        .existsByExamIdAndStudentIdAndActiveTrue(
                                examId,
                                userId);
        };
    }
}
