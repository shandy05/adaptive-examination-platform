
package com.examplatform.service;

import com.examplatform.dto.exam.ExamQuestionRuleRequest;
import com.examplatform.dto.exam.ExamQuestionRuleResponse;
import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamQuestionRule;
import com.examplatform.enums.Difficulty;
import com.examplatform.enums.ExamStatus;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.enums.Role;
import com.examplatform.repository.ExamQuestionRuleRepository;
import com.examplatform.repository.ExamRepository;
import com.examplatform.repository.QuestionRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamQuestionRuleServiceTest {

        @Mock
        private ExamQuestionRuleRepository ruleRepository;

        @Mock
        private ExamRepository examRepository;

        @Mock
        private QuestionRepository questionRepository;

        @InjectMocks
        private ExamQuestionRuleService ruleService;

        private Exam exam;
        private Authentication teacherAuthentication;

        @BeforeEach
        void setUp() {

                AppUser teacher = new AppUser();
                teacher.setFullName("Test Teacher");
                teacher.setEmail("teacher@example.com");
                teacher.setPassword("encoded-password");
                teacher.setRole(Role.TEACHER);

                exam = new Exam();

                ReflectionTestUtils.setField(exam, "id", 1L);

                exam.setTitle("Java Assessment");
                exam.setSubject("Java");
                exam.setDurationMinutes(60);
                exam.setTotalMarks(100);
                exam.setStartTime(LocalDateTime.of(2027, 1, 10, 10, 0));
                exam.setEndTime(LocalDateTime.of(2027, 1, 10, 12, 0));
                exam.setStatus(ExamStatus.DRAFT);
                exam.setCreatedBy(teacher);

                teacherAuthentication = new UsernamePasswordAuthenticationToken(
                                "teacher@example.com",
                                null,
                                List.of(new SimpleGrantedAuthority("ROLE_TEACHER")));
        }

        @Test
        void configureRulesShouldSaveValidRules() {

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                when(questionRepository
                                .countBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                "Java", Difficulty.EASY))
                                .thenReturn(10L);

                when(questionRepository
                                .countBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                "Java", Difficulty.MEDIUM))
                                .thenReturn(20L);

                List<ExamQuestionRuleRequest> requests = List.of(
                                new ExamQuestionRuleRequest(Difficulty.EASY, 5),
                                new ExamQuestionRuleRequest(Difficulty.MEDIUM, 10));

                when(ruleRepository.saveAll(anyList()))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                List<ExamQuestionRuleResponse> result = ruleService.configureRules(
                                1L,
                                requests,
                                teacherAuthentication);

                assertEquals(2, result.size());
                assertEquals(1L, result.get(0).examId());
                assertEquals(Difficulty.EASY, result.get(0).difficulty());
                assertEquals(5, result.get(0).questionCount());
                assertEquals(Difficulty.MEDIUM, result.get(1).difficulty());
                assertEquals(10, result.get(1).questionCount());

                verify(ruleRepository).deleteByExamId(1L);
                verify(ruleRepository).saveAll(anyList());
        }

        @Test
        void configureRulesShouldRejectEmptyRequests() {

                assertThrows(
                                IllegalArgumentException.class,
                                () -> ruleService.configureRules(
                                                1L,
                                                List.of(),
                                                teacherAuthentication));

                verify(examRepository, never()).findById(anyLong());
        }

        @Test
        void configureRulesShouldRejectDuplicateDifficulties() {

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                List<ExamQuestionRuleRequest> requests = List.of(
                                new ExamQuestionRuleRequest(Difficulty.EASY, 3),
                                new ExamQuestionRuleRequest(Difficulty.EASY, 5));

                assertThrows(
                                IllegalArgumentException.class,
                                () -> ruleService.configureRules(
                                                1L,
                                                requests,
                                                teacherAuthentication));

                verify(ruleRepository, never()).saveAll(anyList());
        }

        @Test
        void configureRulesShouldRejectZeroQuestionCount() {

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                List<ExamQuestionRuleRequest> requests = List.of(
                                new ExamQuestionRuleRequest(Difficulty.EASY, 0));

                assertThrows(
                                IllegalArgumentException.class,
                                () -> ruleService.configureRules(
                                                1L,
                                                requests,
                                                teacherAuthentication));

                verify(ruleRepository, never()).saveAll(anyList());
        }

        @Test
        void configureRulesShouldRejectInsufficientQuestions() {

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                when(questionRepository
                                .countBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                "Java", Difficulty.HARD))
                                .thenReturn(2L);

                List<ExamQuestionRuleRequest> requests = List.of(
                                new ExamQuestionRuleRequest(Difficulty.HARD, 5));

                assertThrows(
                                IllegalArgumentException.class,
                                () -> ruleService.configureRules(
                                                1L,
                                                requests,
                                                teacherAuthentication));

                verify(ruleRepository, never()).saveAll(anyList());
        }

        @Test
        void configureRulesShouldRejectAnotherTeachersExam() {

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                Authentication anotherTeacher = new UsernamePasswordAuthenticationToken(
                                "another@example.com",
                                null,
                                List.of(new SimpleGrantedAuthority("ROLE_TEACHER")));

                assertThrows(
                                AccessDeniedException.class,
                                () -> ruleService.configureRules(
                                                1L,
                                                List.of(
                                                                new ExamQuestionRuleRequest(
                                                                                Difficulty.EASY, 5)),
                                                anotherTeacher));

                verify(ruleRepository, never()).saveAll(anyList());
        }

        @Test
        void configureRulesShouldReturnNotFoundForUnknownExam() {

                when(examRepository.findById(99L))
                                .thenReturn(Optional.empty());

                assertThrows(
                                ResponseStatusException.class,
                                () -> ruleService.configureRules(
                                                99L,
                                                List.of(
                                                                new ExamQuestionRuleRequest(
                                                                                Difficulty.EASY, 5)),
                                                teacherAuthentication));
        }

        @Test
        void getRulesShouldReturnSavedRules() {

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                ExamQuestionRule rule = new ExamQuestionRule();
                rule.setExam(exam);
                rule.setDifficulty(Difficulty.EASY);
                rule.setQuestionCount(5);

                when(ruleRepository.findByExamId(1L))
                                .thenReturn(List.of(rule));

                List<ExamQuestionRuleResponse> result = ruleService.getRules(1L, teacherAuthentication);

                assertEquals(1, result.size());
                assertEquals(Difficulty.EASY, result.get(0).difficulty());
                assertEquals(5, result.get(0).questionCount());
                assertEquals(1L, result.get(0).examId());
        }

        @Test
        void adaptiveExamShouldAcceptPoolLargeEnoughForTarget() {

                exam.setSelectionMode(QuestionSelectionMode.ADAPTIVE);
                exam.setAdaptiveQuestionCount(10);

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                when(questionRepository
                                .countBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                "Java", Difficulty.EASY))
                                .thenReturn(10L);

                when(questionRepository
                                .countBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                "Java", Difficulty.MEDIUM))
                                .thenReturn(10L);

                List<ExamQuestionRuleRequest> requests = List.of(
                                new ExamQuestionRuleRequest(Difficulty.EASY, 5),
                                new ExamQuestionRuleRequest(Difficulty.MEDIUM, 5));

                when(ruleRepository.saveAll(anyList()))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                List<ExamQuestionRuleResponse> result = ruleService.configureRules(
                                1L,
                                requests,
                                teacherAuthentication);

                assertEquals(2, result.size());
                verify(ruleRepository).saveAll(anyList());
        }

        @Test
        void adaptiveExamShouldRejectPoolSmallerThanTarget() {

                exam.setSelectionMode(QuestionSelectionMode.ADAPTIVE);
                exam.setAdaptiveQuestionCount(10);

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                when(questionRepository
                                .countBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                "Java", Difficulty.EASY))
                                .thenReturn(10L);

                when(questionRepository
                                .countBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                "Java", Difficulty.MEDIUM))
                                .thenReturn(10L);

                List<ExamQuestionRuleRequest> requests = List.of(
                                new ExamQuestionRuleRequest(Difficulty.EASY, 5),
                                new ExamQuestionRuleRequest(Difficulty.MEDIUM, 4));

                assertThrows(
                                IllegalArgumentException.class,
                                () -> ruleService.configureRules(
                                                1L,
                                                requests,
                                                teacherAuthentication));

                verify(ruleRepository, never()).saveAll(anyList());
        }

        @Test
        void configureRulesShouldRejectScheduledExam() {

                exam.setStatus(ExamStatus.SCHEDULED);

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                assertThrows(
                                IllegalStateException.class,
                                () -> ruleService.configureRules(
                                                1L,
                                                List.of(
                                                                new ExamQuestionRuleRequest(
                                                                                Difficulty.EASY, 5)),
                                                teacherAuthentication));

                verifyNoInteractions(ruleRepository, questionRepository);
        }

        @Test
        void configureRulesShouldRejectLiveExam() {

                exam.setStatus(ExamStatus.LIVE);

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                assertThrows(
                                IllegalStateException.class,
                                () -> ruleService.configureRules(
                                                1L,
                                                List.of(
                                                                new ExamQuestionRuleRequest(
                                                                                Difficulty.EASY, 5)),
                                                teacherAuthentication));

                verifyNoInteractions(ruleRepository, questionRepository);
        }

        @Test
        void configureRulesShouldRejectCompletedExam() {

                exam.setStatus(ExamStatus.COMPLETED);

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                assertThrows(
                                IllegalStateException.class,
                                () -> ruleService.configureRules(
                                                1L,
                                                List.of(
                                                                new ExamQuestionRuleRequest(
                                                                                Difficulty.EASY, 5)),
                                                teacherAuthentication));

                verifyNoInteractions(ruleRepository, questionRepository);
        }
}
