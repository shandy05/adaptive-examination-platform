
package com.examplatform.scheduler;

import com.examplatform.entity.ExamAttempt;
import com.examplatform.enums.AttemptStatus;
import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.service.ExamAnswerService;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamAttemptExpirationSchedulerTest {

        @Mock
        private ExamAttemptRepository attemptRepository;

        @Mock
        private ExamAnswerService examAnswerService;

        @InjectMocks
        private ExamAttemptExpirationScheduler scheduler;

        @Test
        void shouldExpireOverdueInProgressAttempts() {

                ExamAttempt overdueAttempt = mock(ExamAttempt.class);

                when(attemptRepository.findByStatusAndDeadlineAtLessThanEqual(
                                eq(AttemptStatus.IN_PROGRESS),
                                any(LocalDateTime.class)))
                                .thenReturn(List.of(overdueAttempt));

                scheduler.expireOverdueAttempts();

                verify(attemptRepository).findByStatusAndDeadlineAtLessThanEqual(
                                eq(AttemptStatus.IN_PROGRESS),
                                any(LocalDateTime.class));

                verify(examAnswerService).expireAttempt(overdueAttempt);
        }

        @Test
        void shouldNotExpireAttemptsWhenNoOverdueAttemptsExist() {

                when(attemptRepository.findByStatusAndDeadlineAtLessThanEqual(
                                eq(AttemptStatus.IN_PROGRESS),
                                any(LocalDateTime.class)))
                                .thenReturn(List.of());

                scheduler.expireOverdueAttempts();

                verify(examAnswerService, never())
                                .expireAttempt(any());
        }

        @Test
        void shouldNotProcessAlreadyExpiredAttempts() {

                when(attemptRepository.findByStatusAndDeadlineAtLessThanEqual(
                                eq(AttemptStatus.IN_PROGRESS),
                                any(LocalDateTime.class)))
                                .thenReturn(List.of());

                scheduler.expireOverdueAttempts();

                verify(attemptRepository).findByStatusAndDeadlineAtLessThanEqual(
                                eq(AttemptStatus.IN_PROGRESS),
                                any(LocalDateTime.class));

                verify(examAnswerService, never())
                                .expireAttempt(any());
        }
}
