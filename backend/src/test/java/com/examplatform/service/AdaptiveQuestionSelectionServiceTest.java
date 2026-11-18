
package com.examplatform.service;

import com.examplatform.dto.attempt.AttemptQuestionResponse;
import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.entity.ExamAttempt;
import com.examplatform.entity.ExamAttemptQuestion;
import com.examplatform.entity.ExamQuestionRule;
import com.examplatform.entity.Question;
import com.examplatform.entity.QuestionOption;
import com.examplatform.enums.AttemptStatus;
import com.examplatform.enums.Difficulty;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.enums.QuestionType;
import com.examplatform.repository.ExamAttemptRepository;
import com.examplatform.repository.ExamQuestionRuleRepository;
import com.examplatform.repository.QuestionRepository;
import com.examplatform.repository.UserRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AdaptiveQuestionSelectionServiceTest {

        @Mock
        private ExamAttemptRepository attemptRepository;

        @Mock
        private ExamQuestionRuleRepository ruleRepository;

        @Mock
        private QuestionRepository questionRepository;

        @Mock
        private UserRepository userRepository;

        @Mock
        private AppUser student;

        @Mock
        private Exam exam;

        private AdaptiveQuestionSelectionService service;

        private ExamAttempt attempt;

        private List<ExamQuestionRule> rules;

        private Question easyCandidate;
        private Question mediumCandidate;
        private Question hardCandidate;

        @BeforeEach
        void setUp() {

                service = new AdaptiveQuestionSelectionService(
                                attemptRepository,
                                ruleRepository,
                                questionRepository,
                                userRepository);

                when(student.getId()).thenReturn(10L);

                when(exam.getId()).thenReturn(1L);
                when(exam.getSubject()).thenReturn("Java Programming");
                when(exam.getSelectionMode())
                                .thenReturn(QuestionSelectionMode.ADAPTIVE);
                when(exam.getAdaptiveQuestionCount()).thenReturn(10);

                attempt = new ExamAttempt();

                attempt.setExam(exam);
                attempt.setStudent(student);
                attempt.setStatus(AttemptStatus.IN_PROGRESS);
                attempt.setStartedAt(LocalDateTime.now().minusMinutes(5));
                attempt.setDeadlineAt(LocalDateTime.now().plusMinutes(30));

                rules = List.of(
                                createRule(Difficulty.EASY, 10),
                                createRule(Difficulty.MEDIUM, 10),
                                createRule(Difficulty.HARD, 10));

                easyCandidate = createQuestion(101L, Difficulty.EASY);
                mediumCandidate = createQuestion(102L, Difficulty.MEDIUM);
                hardCandidate = createQuestion(103L, Difficulty.HARD);

                when(userRepository.findByEmailIgnoreCase("student@example.com"))
                                .thenReturn(Optional.of(student));

                when(attemptRepository.findByIdAndStudentIdForUpdate(1L, 10L))
                                .thenReturn(Optional.of(attempt));

                when(ruleRepository.findByExamId(1L))
                                .thenReturn(rules);

                when(questionRepository
                                .findBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                "Java Programming",
                                                Difficulty.EASY))
                                .thenReturn(List.of(easyCandidate));

                when(questionRepository
                                .findBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                "Java Programming",
                                                Difficulty.MEDIUM))
                                .thenReturn(List.of(mediumCandidate));

                when(questionRepository
                                .findBySubjectIgnoreCaseAndDifficultyAndActiveTrue(
                                                "Java Programming",
                                                Difficulty.HARD))
                                .thenReturn(List.of(hardCandidate));
        }

        @Test
        void shouldMaintainMediumDifficultyBeforeFiveAnswers() {

                addAnsweredQuestion(1L, Difficulty.MEDIUM, true);
                addAnsweredQuestion(2L, Difficulty.MEDIUM, false);
                addAnsweredQuestion(3L, Difficulty.MEDIUM, true);
                addAnsweredQuestion(4L, Difficulty.MEDIUM, true);

                AttemptQuestionResponse response = service.getNextQuestion(
                                1L,
                                "student@example.com");

                assertNotNull(response);
                assertEquals(Difficulty.MEDIUM, response.difficulty());
                assertEquals(5, response.questionOrder());
        }

        @Test
        void shouldIncreaseDifficultyAfterFourCorrectAnswers() {

                addFiveAnswers(Difficulty.MEDIUM, 4);

                AttemptQuestionResponse response = service.getNextQuestion(
                                1L,
                                "student@example.com");

                assertNotNull(response);
                assertEquals(Difficulty.HARD, response.difficulty());
        }

        @Test
        void shouldMaintainDifficultyAfterThreeCorrectAnswers() {

                addFiveAnswers(Difficulty.MEDIUM, 3);

                AttemptQuestionResponse response = service.getNextQuestion(
                                1L,
                                "student@example.com");

                assertNotNull(response);
                assertEquals(Difficulty.MEDIUM, response.difficulty());
        }

        @Test
        void shouldDecreaseDifficultyAfterTwoCorrectAnswers() {

                addFiveAnswers(Difficulty.MEDIUM, 2);

                AttemptQuestionResponse response = service.getNextQuestion(
                                1L,
                                "student@example.com");

                assertNotNull(response);
                assertEquals(Difficulty.EASY, response.difficulty());
        }

        @Test
        void shouldNotIncreaseBeyondHardDifficulty() {

                addFiveAnswers(Difficulty.HARD, 5);

                AttemptQuestionResponse response = service.getNextQuestion(
                                1L,
                                "student@example.com");

                assertNotNull(response);
                assertEquals(Difficulty.HARD, response.difficulty());
        }

        @Test
        void shouldNotDecreaseBelowEasyDifficulty() {

                addFiveAnswers(Difficulty.EASY, 0);

                AttemptQuestionResponse response = service.getNextQuestion(
                                1L,
                                "student@example.com");

                assertNotNull(response);
                assertEquals(Difficulty.EASY, response.difficulty());
        }

        @Test
        void shouldNotAllocateDuplicateQuestions() {

                addAnsweredQuestion(101L, Difficulty.MEDIUM, true);
                addAnsweredQuestion(2L, Difficulty.MEDIUM, true);
                addAnsweredQuestion(3L, Difficulty.MEDIUM, true);
                addAnsweredQuestion(4L, Difficulty.MEDIUM, true);
                addAnsweredQuestion(5L, Difficulty.MEDIUM, true);

                AttemptQuestionResponse response = service.getNextQuestion(
                                1L,
                                "student@example.com");

                assertNotNull(response);
                assertNotEquals(101L, response.questionId());
                assertEquals(103L, response.questionId());
        }

        @Test
        void shouldStopWhenAdaptiveQuestionLimitIsReached() {

                when(exam.getAdaptiveQuestionCount()).thenReturn(5);

                addFiveAnswers(Difficulty.MEDIUM, 5);

                AttemptQuestionResponse response = service.getNextQuestion(
                                1L,
                                "student@example.com");

                assertNull(response);

                verify(ruleRepository, never()).findByExamId(anyLong());
                verify(attemptRepository, never()).save(any());
        }

        private void addFiveAnswers(
                        Difficulty difficulty,
                        int correctCount) {

                for (int i = 1; i <= 5; i++) {

                        boolean correct = i <= correctCount;

                        addAnsweredQuestion(
                                        (long) i,
                                        difficulty,
                                        correct);
                }
        }

        private void addAnsweredQuestion(
                        Long questionId,
                        Difficulty difficulty,
                        boolean correct) {

                Question question = createQuestion(questionId, difficulty);

                QuestionOption selectedOption = mock(QuestionOption.class);

                when(selectedOption.isCorrect()).thenReturn(correct);

                ExamAttemptQuestion allocated = new ExamAttemptQuestion();

                allocated.setQuestion(question);
                allocated.setQuestionOrder(
                                attempt.getAllocatedQuestions().size() + 1);
                allocated.setSelectedOption(selectedOption);

                attempt.addAllocatedQuestion(allocated);
        }

        private Question createQuestion(
                        Long id,
                        Difficulty difficulty) {

                Question question = mock(Question.class);

                lenient().when(question.getId()).thenReturn(id);
                lenient().when(question.getDifficulty()).thenReturn(difficulty);
                lenient().when(question.getSubject()).thenReturn("Java Programming");
                lenient().when(question.getTopic()).thenReturn("Core Java");
                lenient().when(question.getQuestionText())
                                .thenReturn("Sample question " + id);
                lenient().when(question.getType()).thenReturn(QuestionType.MCQ);
                lenient().when(question.getMarks()).thenReturn(2.0);
                lenient().when(question.getOptions()).thenReturn(new ArrayList<>());

                return question;
        }

        private ExamQuestionRule createRule(
                        Difficulty difficulty,
                        int questionCount) {

                ExamQuestionRule rule = new ExamQuestionRule();

                rule.setExam(exam);
                rule.setDifficulty(difficulty);
                rule.setQuestionCount(questionCount);

                return rule;
        }
}
