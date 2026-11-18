
package com.examplatform.scheduler;

import com.examplatform.entity.ExamAttempt;
import com.examplatform.enums.AttemptStatus;
import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.service.ExamAnswerService;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Component
public class ExamAttemptExpirationScheduler {

    private final ExamAttemptRepository attemptRepository;
    private final ExamAnswerService examAnswerService;

    public ExamAttemptExpirationScheduler(
            ExamAttemptRepository attemptRepository,
            ExamAnswerService examAnswerService) {

        this.attemptRepository = attemptRepository;
        this.examAnswerService = examAnswerService;
    }

    @Scheduled(fixedDelay = 30000)
    @Transactional
    public void expireOverdueAttempts() {

        List<ExamAttempt> overdueAttempts = attemptRepository.findByStatusAndDeadlineAtLessThanEqual(
                AttemptStatus.IN_PROGRESS,
                LocalDateTime.now());

        for (ExamAttempt attempt : overdueAttempts) {
            examAnswerService.expireAttempt(attempt);
        }
    }
}
