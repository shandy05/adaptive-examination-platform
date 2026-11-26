
package com.examplatform.service;

import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamAttempt;
import com.examplatform.entity.ExamQuestionRule;
import com.examplatform.entity.Question;

import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.Difficulty;
import com.examplatform.enums.ExamStatus;
import com.examplatform.enums.QuestionSelectionMode;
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

import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamAttemptInactiveQuestionSelectionTest {

    private static final Long EXAM_ID = 14L;
    private static final Long STUDENT_ID = 10L;

    private static final String STUDENT_EMAIL = "student@example.com";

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

    private Exam exam;

    @BeforeEach
    void setUp() {

        AppUser student = new AppUser();

        student.setEmail(STUDENT_EMAIL);
        student.setRole(Role.STUDENT);
        student.setEnabled(true);

        ReflectionTestUtils.setField(
                student,
                "id",
                STUDENT_ID);

        exam = new Exam();

        exam.setTitle("Inactive Question Selection Test");
        exam.setSubject("ExamSphere QA");
        exam.setStatus(ExamStatus.LIVE);
        exam.setSelectionMode(QuestionSelectionMode.FIXED);
        exam.setDurationMinutes(30);
        exam.setTotalMarks(5);

        exam.setStartTime(
                LocalDateTime.now().minusMinutes(5));

        exam.setEndTime(
                LocalDateTime.now().plusHours(1));

        ExamQuestionRule rule = new ExamQuestionRule();

        rule.setDifficulty(Difficulty.MEDIUM);
        rule.setQuestionCount(1);

        when(userRepository.findByEmailIgnoreCase(
                STUDENT_EMAIL)).thenReturn(Optional.of(student));

        when(examRepository.findById(EXAM_ID))
                .thenReturn(Optional.of(exam));

        when(assignmentRepository
                .existsByExamIdAndStudentIdAndActiveTrue(
                        EXAM_ID,
                        STUDENT_ID))
                .thenReturn(true);

        when(attemptRepository.findByExamIdAndStudentId(
                EXAM_ID,
                STUDENT_ID)).thenReturn(List.of());

        when(ruleRepository.findByExamId(EXAM_ID))
                .thenReturn(List.of(rule));
    }

    // =====================================================
    // TEST 1
    // A question marked inactive cannot be allocated.
    // =====================================================

    @Test
    void shouldRejectAllocationWhenOnlyQuestionIsInactive() {

        Question inactiveQuestion = createQuestion(
                14L,
                false);

        when(questionRepository.findAll())
                .thenReturn(List.of(inactiveQuestion));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> attemptService.startAttempt(
                        EXAM_ID,
                        STUDENT_EMAIL));

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode());

        assertTrue(
                exception.getReason().contains(
                        "Insufficient active questions"));

        verify(attemptRepository, never())
                .save(any(ExamAttempt.class));
    }

    // =====================================================
    // TEST 2
    // When active and inactive questions coexist,
    // only the active question may be allocated.
    // =====================================================

    @Test
    void shouldAllocateOnlyActiveQuestion() {

        Question inactiveQuestion = createQuestion(
                14L,
                false);

        Question activeQuestion = createQuestion(
                15L,
                true);

        when(questionRepository.findAll())
                .thenReturn(List.of(
                        inactiveQuestion,
                        activeQuestion));

        when(attemptRepository.save(
                any(ExamAttempt.class))).thenAnswer(
                        invocation -> invocation.getArgument(0));

        ExamAttempt attempt = attemptService.startAttempt(
                EXAM_ID,
                STUDENT_EMAIL);

        assertNotNull(attempt);

        assertEquals(
                AttemptStatus.IN_PROGRESS,
                attempt.getStatus());

        assertEquals(
                1,
                attempt.getAllocatedQuestions().size());

        Question allocatedQuestion = attempt.getAllocatedQuestions()
                .get(0)
                .getQuestion();

        assertSame(
                activeQuestion,
                allocatedQuestion);

        assertNotSame(
                inactiveQuestion,
                allocatedQuestion);

        assertTrue(allocatedQuestion.isActive());

        verify(attemptRepository)
                .save(any(ExamAttempt.class));
    }

    // =====================================================
    // HELPER
    // Create a question with a controlled active status.
    // =====================================================

    private Question createQuestion(
            Long id,
            boolean active) {

        Question question = new Question();

        ReflectionTestUtils.setField(
                question,
                "id",
                id);

        question.setQuestionText(
                "Test question #" + id);

        question.setSubject("ExamSphere QA");
        question.setDifficulty(Difficulty.MEDIUM);
        question.setMarks(5);
        question.setActive(active);

        return question;
    }
}
