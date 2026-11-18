
package com.examplatform.repository;

import com.examplatform.entity.Question;
import com.examplatform.enums.Difficulty;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface QuestionRepository
                extends JpaRepository<Question, Long>,
                JpaSpecificationExecutor<Question> {

        List<Question> findByActiveTrue();

        List<Question> findBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                        String subject,
                        Difficulty difficulty);

        long countBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                        String subject,
                        Difficulty difficulty);
}
