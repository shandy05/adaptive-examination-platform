
package com.examplatform.repository;

import com.examplatform.entity.ExamAssignment;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ExamAssignmentRepository
                extends JpaRepository<ExamAssignment, Long> {

        Optional<ExamAssignment> findByExamIdAndStudentId(
                        Long examId,
                        Long studentId);

        boolean existsByExamIdAndStudentId(
                        Long examId,
                        Long studentId);

        boolean existsByExamIdAndStudentIdAndActiveTrue(
                        Long examId,
                        Long studentId);

        List<ExamAssignment> findByExamId(Long examId);

        List<ExamAssignment> findByExamIdAndActiveTrue(Long examId);

        long countByExamIdAndActiveTrue(Long examId);

        List<ExamAssignment> findByStudentIdAndActiveTrue(Long studentId);

        List<ExamAssignment> findByStudentId(Long studentId);
}
