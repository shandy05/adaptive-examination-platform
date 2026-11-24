
package com.examplatform.service;

import com.examplatform.dto.assignment.ExamAssignmentRequest;
import com.examplatform.dto.assignment.ExamAssignmentResponse;

import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamAssignment;

import com.examplatform.enums.ExamStatus;
import com.examplatform.enums.Role;

import com.examplatform.repository.ExamAssignmentRepository;
import com.examplatform.repository.ExamRepository;
import com.examplatform.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class ExamAssignmentService {

        private final ExamAssignmentRepository assignmentRepository;
        private final ExamRepository examRepository;
        private final UserRepository userRepository;

        public ExamAssignmentService(
                        ExamAssignmentRepository assignmentRepository,
                        ExamRepository examRepository,
                        UserRepository userRepository) {

                this.assignmentRepository = assignmentRepository;
                this.examRepository = examRepository;
                this.userRepository = userRepository;
        }

        @Transactional
        public ExamAssignmentResponse assignExam(
                        Long examId,
                        ExamAssignmentRequest request,
                        Authentication authentication) {

                Exam exam = getAuthorizedExam(
                                examId,
                                authentication);

                if (exam.getStatus() != ExamStatus.SCHEDULED) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Students can only be assigned to scheduled examinations");
                }

                if (request == null || request.studentId() == null) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "Student ID is required");
                }

                AppUser student = userRepository
                                .findById(request.studentId())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Student not found"));

                if (student.getRole() != Role.STUDENT) {
                        throw new ResponseStatusException(
                                        HttpStatus.BAD_REQUEST,
                                        "The selected user is not a student");
                }

                if (!student.isEnabled()) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Cannot assign an examination to a disabled student");
                }

                if (assignmentRepository.existsByExamIdAndStudentId(
                                examId,
                                student.getId())) {

                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "This examination has already been assigned to the student");
                }

                AppUser assignedBy = userRepository
                                .findByEmailIgnoreCase(authentication.getName())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Assigning user not found"));

                ExamAssignment assignment = new ExamAssignment();

                assignment.setExam(exam);
                assignment.setStudent(student);
                assignment.setAssignedBy(assignedBy);
                assignment.setActive(true);

                return mapToResponse(
                                assignmentRepository.save(assignment));
        }

        @Transactional(readOnly = true)
        public List<ExamAssignmentResponse> getExamAssignments(
                        Long examId,
                        Authentication authentication) {

                getAuthorizedExam(
                                examId,
                                authentication);

                return assignmentRepository
                                .findByExamId(examId)
                                .stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional(readOnly = true)
        public List<ExamAssignmentResponse> getMyAssignments(
                        Authentication authentication) {

                AppUser student = getAuthenticatedStudent(
                                authentication);

                return assignmentRepository
                                .findByStudentIdAndActiveTrue(student.getId())
                                .stream()
                                .map(this::mapToResponse)
                                .toList();
        }

        @Transactional
        public ExamAssignmentResponse revokeAssignment(
                        Long examId,
                        Long assignmentId,
                        Authentication authentication) {

                getAuthorizedExam(
                                examId,
                                authentication);

                ExamAssignment assignment = assignmentRepository
                                .findById(assignmentId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Assignment not found"));

                if (!assignment.getExam().getId().equals(examId)) {
                        throw new ResponseStatusException(
                                        HttpStatus.NOT_FOUND,
                                        "Assignment does not belong to this examination");
                }

                if (!assignment.isActive()) {
                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Assignment is already inactive");
                }

                if (assignment.getExam().getStatus() != ExamStatus.SCHEDULED) {

                        throw new ResponseStatusException(
                                        HttpStatus.CONFLICT,
                                        "Assignments can only be revoked before the examination starts");
                }

                assignment.setActive(false);

                return mapToResponse(
                                assignmentRepository.save(assignment));
        }

        private AppUser getAuthenticatedStudent(
                        Authentication authentication) {

                AppUser student = userRepository
                                .findByEmailIgnoreCase(authentication.getName())
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Student not found"));

                if (student.getRole() != Role.STUDENT) {
                        throw new AccessDeniedException(
                                        "Only students can view their exam assignments");
                }

                return student;
        }

        private Exam getAuthorizedExam(
                        Long examId,
                        Authentication authentication) {

                Exam exam = examRepository
                                .findById(examId)
                                .orElseThrow(() -> new ResponseStatusException(
                                                HttpStatus.NOT_FOUND,
                                                "Examination not found"));

                boolean isAdmin = authentication
                                .getAuthorities()
                                .stream()
                                .anyMatch(authority -> authority.getAuthority()
                                                .equals("ROLE_ADMIN"));

                boolean isOwner = exam
                                .getCreatedBy()
                                .getEmail()
                                .equalsIgnoreCase(authentication.getName());

                if (!isAdmin && !isOwner) {
                        throw new AccessDeniedException(
                                        "You are not allowed to manage this examination");
                }

                return exam;
        }

        private ExamAssignmentResponse mapToResponse(
                        ExamAssignment assignment) {

                Exam exam = assignment.getExam();

                return new ExamAssignmentResponse(
                                assignment.getId(),

                                exam.getId(),
                                exam.getTitle(),

                                assignment.getStudent().getId(),
                                assignment.getStudent().getFullName(),
                                assignment.getStudent().getEmail(),

                                assignment.getAssignedBy().getId(),
                                assignment.getAssignedBy().getFullName(),

                                assignment.getAssignedAt(),
                                assignment.isActive(),

                                exam.getSubject(),
                                exam.getStatus(),
                                exam.getStartTime(),
                                exam.getEndTime(),
                                exam.getDurationMinutes(),
                                exam.getTotalMarks());
        }
}
