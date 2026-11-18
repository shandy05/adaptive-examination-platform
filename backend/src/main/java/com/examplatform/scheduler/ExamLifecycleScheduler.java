
package com.examplatform.scheduler;

import com.examplatform.dto.notification.ExamNotification;
import com.examplatform.entity.Exam;
import com.examplatform.enums.ExamStatus;
import com.examplatform.event.ExamStatusChangedEvent;
import com.examplatform.repository.ExamRepository;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Component
public class ExamLifecycleScheduler {

        private final ExamRepository examRepository;
        private final ApplicationEventPublisher eventPublisher;

        public ExamLifecycleScheduler(
                        ExamRepository examRepository,
                        ApplicationEventPublisher eventPublisher) {

                this.examRepository = examRepository;
                this.eventPublisher = eventPublisher;
        }

        @Scheduled(fixedDelay = 30000)
        @Transactional
        public void updateExamStatuses() {

                LocalDateTime now = LocalDateTime.now();

                List<Exam> scheduledExams = examRepository.findByStatusAndStartTimeLessThanEqual(
                                ExamStatus.SCHEDULED,
                                now);

                for (Exam exam : scheduledExams) {

                        exam.setStatus(ExamStatus.LIVE);

                        eventPublisher.publishEvent(
                                        new ExamStatusChangedEvent(
                                                        new ExamNotification(
                                                                        exam.getId(),
                                                                        exam.getTitle(),
                                                                        "EXAM_STARTED",
                                                                        "The examination has started.")));
                }

                List<Exam> liveExams = examRepository.findByStatusAndEndTimeLessThanEqual(
                                ExamStatus.LIVE,
                                now);

                for (Exam exam : liveExams) {

                        exam.setStatus(ExamStatus.COMPLETED);

                        eventPublisher.publishEvent(
                                        new ExamStatusChangedEvent(
                                                        new ExamNotification(
                                                                        exam.getId(),
                                                                        exam.getTitle(),
                                                                        "EXAM_COMPLETED",
                                                                        "The examination has been completed.")));
                }
        }
}
