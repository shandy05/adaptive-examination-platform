package com.examplatform.repository;

import com.examplatform.entity.Exam;
import com.examplatform.enums.ExamStatus;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface ExamRepository extends JpaRepository<Exam, Long> {

        List<Exam> findByCreatedById(Long createdById);

        List<Exam> findByStatus(ExamStatus status);

        long countByStatus(ExamStatus status);

        List<Exam> findByCreatedByIdAndStatus(
                        Long createdById,
                        ExamStatus status);

        List<Exam> findByStatusAndStartTimeLessThanEqual(
                        ExamStatus status,
                        LocalDateTime startTime);

        List<Exam> findByStatusAndEndTimeLessThanEqual(
                        ExamStatus status,
                        LocalDateTime endTime);

        boolean existsByTitleIgnoreCase(String title);

        boolean existsByIdAndCreatedById(
                        Long examId,
                        Long teacherId);
}