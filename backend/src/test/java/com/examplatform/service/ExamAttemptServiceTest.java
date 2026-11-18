
package com.examplatform.service;

import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamAttempt;
import com.examplatform.entity.ExamQuestionRule;
import com.examplatform.entity.Question;
import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.Difficulty;
import com.examplatform.enums.ExamStatus;
import com.examplatform.enums.Role;
import com.examplatform.repository.ExamAssignmentRepository;
import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.repository.ExamQuestionRuleRepository;
import com.examplatform.repository.ExamRepository;
import com.examplatform.repository.QuestionRepository;
import com.examplatform.repository.UserRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamAttemptServiceTest {

        @Mock
        private ExamAttemptRepository attemptRepository;

        @Mock
        private ExamQuestionRuleRepository ruleRepository;

        @Mock
        private ExamRepository examRepository;

        @Mock
        private QuestionRepository questionRepository;

        @Mock
        private UserRepository userRepository;

        @Mock
        private ExamAssignmentRepository assignmentRepository;

        @InjectMocks
        private ExamAttemptService attemptService;

        private AppUser student;
        private Exam exam;
        private ExamAttempt existingAttempt;

        @BeforeEach
        void setUp() {

                student = new AppUser();
                student.setEmail("student.test@example.com");
                student.setRole(Role.STUDENT);
                student.setEnabled(true);

                ReflectionTestUtils.setField(student, "id", 10L);

                exam = new Exam();
                exam.setTitle("Java Programming Assessment");
                exam.setSubject("Java Programming");
                exam.setTotalMarks(100);
                exam.setDurationMinutes(60);
                exam.setStartTime(LocalDateTime.now().minusMinutes(10));
                exam.setEndTime(LocalDateTime.now().plusHours(2));
                exam.setStatus(ExamStatus.LIVE);

                existingAttempt = new ExamAttempt();
                existingAttempt.setStudent(student);
                existingAttempt.setExam(exam);
                existingAttempt.setStatus(AttemptStatus.IN_PROGRESS);
                existingAttempt.setStartedAt(
                                LocalDateTime.now().minusMinutes(5));
                existingAttempt.setDeadlineAt(
                                LocalDateTime.now().plusMinutes(55));
        }

        private void mockNewAttemptSetup() {

                when(userRepository.findByEmailIgnoreCase(
                                "student.test@example.com"))
                                .thenReturn(Optional.of(student));

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                when(assignmentRepository.existsByExamIdAndStudentIdAndActiveTrue(
                                1L, 10L))
                                .thenReturn(true);

                when(attemptRepository.findByExamIdAndStudentId(
                                1L, 10L))
                                .thenReturn(List.of());
        }

        @Test
        void shouldReuseExistingInProgressAttempt() {

                when(userRepository.findByEmailIgnoreCase(
                                "student.test@example.com"))
                                .thenReturn(Optional.of(student));

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                when(assignmentRepository.existsByExamIdAndStudentIdAndActiveTrue(
                                1L, 10L))
                                .thenReturn(true);

                when(attemptRepository.findByExamIdAndStudentId(
                                1L, 10L))
                                .thenReturn(List.of(existingAttempt));

                ExamAttempt result = attemptService.startAttempt(
                                1L,
                                "student.test@example.com");

                assertSame(existingAttempt, result);

                verify(attemptRepository, never()).save(any());
                verifyNoInteractions(ruleRepository, questionRepository);
        }

        @Test
        void shouldRejectStudentWithoutActiveAssignment() {

                when(userRepository.findByEmailIgnoreCase(
                                "student.test@example.com"))
                                .thenReturn(Optional.of(student));

                when(examRepository.findById(1L))
                                .thenReturn(Optional.of(exam));

                when(assignmentRepository.existsByExamIdAndStudentIdAndActiveTrue(
                                1L, 10L))
                                .thenReturn(false);

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> attemptService.startAttempt(
                                                1L,
                                                "student.test@example.com"));

                assertEquals(403, exception.getStatusCode().value());

                verify(attemptRepository, never()).save(any());
                verifyNoInteractions(ruleRepository, questionRepository);
        }

        @Test
        void shouldRejectAllocationWhenMarksDoNotMatchExamTotal() {

                mockNewAttemptSetup();

                ExamQuestionRule easyRule = new ExamQuestionRule();
                easyRule.setDifficulty(Difficulty.EASY);
                easyRule.setQuestionCount(1);

                when(ruleRepository.findByExamId(1L))
                                .thenReturn(List.of(easyRule));

                Question question = new Question();
                question.setQuestionText("Test Java question");
                question.setSubject("Java Programming");
                question.setDifficulty(Difficulty.EASY);
                question.setMarks(3);

                when(questionRepository.findAll())
                                .thenReturn(List.of(question));

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> attemptService.startAttempt(
                                                1L,
                                                "student.test@example.com"));

                assertTrue(
                                exception.getReason().contains(
                                                "Allocated question marks total 3.0"));

                verify(attemptRepository, never()).save(any());
        }

        @Test
        void shouldCreateAndSaveAttemptWithCorrectQuestionAllocation() {

                mockNewAttemptSetup();

                List<ExamQuestionRule> rules = new ArrayList<>();

                ExamQuestionRule easyRule = new ExamQuestionRule();
                easyRule.setDifficulty(Difficulty.EASY);
                easyRule.setQuestionCount(1);
                rules.add(easyRule);

                ExamQuestionRule mediumRule = new ExamQuestionRule();
                mediumRule.setDifficulty(Difficulty.MEDIUM);
                mediumRule.setQuestionCount(1);
                rules.add(mediumRule);

                when(ruleRepository.findByExamId(1L))
                                .thenReturn(rules);

                Question easyQuestion = new Question();
                easyQuestion.setQuestionText("Easy Java question");
                easyQuestion.setSubject("Java Programming");
                easyQuestion.setDifficulty(Difficulty.EASY);
                easyQuestion.setMarks(40);

                ReflectionTestUtils.setField(easyQuestion, "id", 101L);

                Question mediumQuestion = new Question();
                mediumQuestion.setQuestionText("Medium Java question");
                mediumQuestion.setSubject("Java Programming");
                mediumQuestion.setDifficulty(Difficulty.MEDIUM);
                mediumQuestion.setMarks(60);

                ReflectionTestUtils.setField(mediumQuestion, "id", 102L);

                when(questionRepository.findAll())
                                .thenReturn(List.of(easyQuestion, mediumQuestion));

                when(attemptRepository.save(any(ExamAttempt.class)))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                ExamAttempt result = attemptService.startAttempt(
                                1L,
                                "student.test@example.com");

                assertNotNull(result);
                assertEquals(AttemptStatus.IN_PROGRESS, result.getStatus());
                assertEquals(2, result.getAllocatedQuestions().size());

                double allocatedMarks = result.getAllocatedQuestions()
                                .stream()
                                .mapToDouble(item -> item.getQuestion().getMarks())
                                .sum();

                assertEquals(100.0, allocatedMarks);

                assertEquals(
                                1,
                                result.getAllocatedQuestions().stream()
                                                .filter(item -> item.getQuestion().getDifficulty() == Difficulty.EASY)
                                                .count());

                assertEquals(
                                1,
                                result.getAllocatedQuestions().stream()
                                                .filter(item -> item.getQuestion().getDifficulty() == Difficulty.MEDIUM)
                                                .count());

                assertTrue(
                                result.getDeadlineAt().isBefore(exam.getEndTime()));

                verify(attemptRepository).save(any(ExamAttempt.class));
        }
}
