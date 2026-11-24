
package com.examplatform.repository;

import com.examplatform.entity.ExamAttemptQuestion;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ExamAttemptQuestionRepository
                extends JpaRepository<ExamAttemptQuestion, Long> {

        List<ExamAttemptQuestion> findByAttemptIdOrderByQuestionOrderAsc(
                        Long attemptId);

        boolean existsByAttemptIdAndQuestionId(
                        Long attemptId,
                        Long questionId);

        boolean existsByQuestion_Id(Long questionId);
}
