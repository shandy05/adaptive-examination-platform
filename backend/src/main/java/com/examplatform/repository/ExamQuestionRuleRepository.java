
package com.examplatform.repository;

import com.examplatform.entity.ExamQuestionRule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ExamQuestionRuleRepository
        extends JpaRepository<ExamQuestionRule, Long> {

    List<ExamQuestionRule> findByExamId(Long examId);

    void deleteByExamId(Long examId);
}
