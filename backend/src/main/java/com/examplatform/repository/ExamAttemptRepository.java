
package com.examplatform.repository;

import com.examplatform.entity.ExamAttempt;
import com.examplatform.enums.AttemptStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import jakarta.persistence.LockModeType;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface ExamAttemptRepository
                extends JpaRepository<ExamAttempt, Long> {

        Optional<ExamAttempt> findByIdAndStudentId(
                        Long attemptId,
                        Long studentId);

        @Lock(LockModeType.PESSIMISTIC_WRITE)
        @Query("""
                        SELECT a
                        FROM ExamAttempt a
                        WHERE a.id = :attemptId
                        AND a.student.id = :studentId
                        """)
        Optional<ExamAttempt> findByIdAndStudentIdForUpdate(
                        @Param("attemptId") Long attemptId,
                        @Param("studentId") Long studentId);

        List<ExamAttempt> findByStudentId(Long studentId);

        List<ExamAttempt> findByExamIdAndStudentId(
                        Long examId,
                        Long studentId);

        List<ExamAttempt> findByExamId(Long examId);

        boolean existsByExamIdAndStudentIdAndStatus(
                        Long examId,
                        Long studentId,
                        AttemptStatus status);

        List<ExamAttempt> findByStatusAndDeadlineAtLessThanEqual(
                        AttemptStatus status,
                        LocalDateTime deadlineAt);
}
