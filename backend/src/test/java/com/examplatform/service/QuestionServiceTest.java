
package com.examplatform.service;

import com.examplatform.dto.question.QuestionRequest;
import com.examplatform.dto.question.QuestionResponse;
import com.examplatform.dto.question.StudentQuestionResponse;

import com.examplatform.entity.AppUser;
import com.examplatform.entity.Question;
import com.examplatform.entity.QuestionOption;

import com.examplatform.enums.Difficulty;
import com.examplatform.enums.QuestionType;
import com.examplatform.enums.Role;

import com.examplatform.repository.ExamAttemptQuestionRepository;
import com.examplatform.repository.QuestionRepository;
import com.examplatform.repository.UserRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class QuestionServiceTest {

        @Mock
        private QuestionRepository questionRepository;

        @Mock
        private UserRepository userRepository;

        @Mock
        private ExamAttemptQuestionRepository attemptQuestionRepository;

        @Mock
        private Authentication authentication;

        @InjectMocks
        private QuestionService questionService;

        private AppUser teacher;
        private AppUser anotherTeacher;
        private AppUser admin;

        @BeforeEach
        void setUp() {
                teacher = createUser(
                                "Test Teacher",
                                "teacher@example.com",
                                Role.TEACHER);

                anotherTeacher = createUser(
                                "Another Teacher",
                                "teacher2@example.com",
                                Role.TEACHER);

                admin = createUser(
                                "Test Admin",
                                "admin@example.com",
                                Role.ADMIN);
        }

        private AppUser createUser(
                        String name,
                        String email,
                        Role role) {

                AppUser user = new AppUser();

                user.setFullName(name);
                user.setEmail(email);
                user.setPassword("encoded-password");
                user.setRole(role);

                return user;
        }

        private QuestionRequest validQuestionRequest() {
                return new QuestionRequest(
                                "Which keyword is used to inherit a class in Java?",
                                "Java",
                                "Inheritance",
                                Difficulty.EASY,
                                QuestionType.MCQ,
                                2.0,
                                List.of(
                                                new QuestionRequest.OptionRequest(
                                                                "implements", false),
                                                new QuestionRequest.OptionRequest(
                                                                "extends", true),
                                                new QuestionRequest.OptionRequest(
                                                                "import", false),
                                                new QuestionRequest.OptionRequest(
                                                                "interface", false)));
        }

        private QuestionRequest requestMatchingExistingQuestion(
                        Question question,
                        String topic) {

                List<QuestionRequest.OptionRequest> options = question.getOptions()
                                .stream()
                                .map(option -> new QuestionRequest.OptionRequest(
                                                option.getOptionText(),
                                                option.isCorrect()))
                                .toList();

                return new QuestionRequest(
                                question.getQuestionText(),
                                question.getSubject(),
                                topic,
                                question.getDifficulty(),
                                question.getType(),
                                question.getMarks(),
                                options);
        }

        private void assertInvalidQuestion(
                        QuestionRequest request) {

                assertThrows(
                                IllegalArgumentException.class,
                                () -> questionService.createQuestion(
                                                request,
                                                authentication));

                verify(questionRepository, never())
                                .save(any(Question.class));
        }

        private Question createExistingQuestion(
                        AppUser creator) {

                Question question = new Question();

                question.setQuestionText("Original question");
                question.setSubject("Java");
                question.setTopic("Basics");
                question.setDifficulty(Difficulty.EASY);
                question.setType(QuestionType.MCQ);
                question.setMarks(2.0);
                question.setCreatedBy(creator);

                question.addOption(
                                createOption("Option A", true));

                question.addOption(
                                createOption("Option B", false));

                question.addOption(
                                createOption("Option C", false));

                question.addOption(
                                createOption("Option D", false));

                return question;
        }

        private QuestionOption createOption(
                        String text,
                        boolean correct) {

                QuestionOption option = new QuestionOption();

                option.setOptionText(text);
                option.setCorrect(correct);

                return option;
        }

        private void mockTeacherAuthentication() {
                when(authentication.getName())
                                .thenReturn("teacher@example.com");

                doReturn(
                                List.of(
                                                new SimpleGrantedAuthority(
                                                                "ROLE_TEACHER")))
                                .when(authentication)
                                .getAuthorities();
        }

        @Test
        void createQuestionShouldSaveValidQuestion() {

                when(authentication.getName())
                                .thenReturn("teacher@example.com");

                when(userRepository.findByEmailIgnoreCase(
                                "teacher@example.com"))
                                .thenReturn(Optional.of(teacher));

                when(questionRepository.save(any(Question.class)))
                                .thenAnswer(
                                                invocation -> invocation.getArgument(0));

                QuestionRequest request = validQuestionRequest();

                QuestionResponse response = questionService.createQuestion(
                                request,
                                authentication);

                assertNotNull(response);

                assertEquals(
                                request.questionText(),
                                response.questionText());

                assertEquals(
                                "Java",
                                response.subject());

                assertEquals(
                                "Inheritance",
                                response.topic());

                assertEquals(
                                Difficulty.EASY,
                                response.difficulty());

                assertEquals(
                                4,
                                response.options().size());

                verify(questionRepository, times(1))
                                .save(any(Question.class));
        }

        @Test
        void createQuestionShouldRejectMissingQuestionText() {

                QuestionRequest request = new QuestionRequest(
                                "",
                                "Java",
                                "Inheritance",
                                Difficulty.EASY,
                                QuestionType.MCQ,
                                2.0,
                                validQuestionRequest().options());

                assertInvalidQuestion(request);
        }

        @Test
        void createQuestionShouldRejectFewerThanFourOptions() {

                QuestionRequest request = new QuestionRequest(
                                "What is Java?",
                                "Java",
                                "Basics",
                                Difficulty.EASY,
                                QuestionType.MCQ,
                                2.0,
                                List.of(
                                                new QuestionRequest.OptionRequest(
                                                                "A", true),
                                                new QuestionRequest.OptionRequest(
                                                                "B", false),
                                                new QuestionRequest.OptionRequest(
                                                                "C", false)));

                assertInvalidQuestion(request);
        }

        @Test
        void createQuestionShouldRejectMoreThanFourOptions() {

                QuestionRequest request = new QuestionRequest(
                                "What is Java?",
                                "Java",
                                "Basics",
                                Difficulty.EASY,
                                QuestionType.MCQ,
                                2.0,
                                List.of(
                                                new QuestionRequest.OptionRequest(
                                                                "A", true),
                                                new QuestionRequest.OptionRequest(
                                                                "B", false),
                                                new QuestionRequest.OptionRequest(
                                                                "C", false),
                                                new QuestionRequest.OptionRequest(
                                                                "D", false),
                                                new QuestionRequest.OptionRequest(
                                                                "E", false)));

                assertInvalidQuestion(request);
        }

        @Test
        void createQuestionShouldRejectNoCorrectAnswer() {

                QuestionRequest request = new QuestionRequest(
                                "What is Java?",
                                "Java",
                                "Basics",
                                Difficulty.EASY,
                                QuestionType.MCQ,
                                2.0,
                                List.of(
                                                new QuestionRequest.OptionRequest(
                                                                "A", false),
                                                new QuestionRequest.OptionRequest(
                                                                "B", false),
                                                new QuestionRequest.OptionRequest(
                                                                "C", false),
                                                new QuestionRequest.OptionRequest(
                                                                "D", false)));

                assertInvalidQuestion(request);
        }

        @Test
        void createQuestionShouldRejectMultipleCorrectAnswers() {

                QuestionRequest request = new QuestionRequest(
                                "What is Java?",
                                "Java",
                                "Basics",
                                Difficulty.EASY,
                                QuestionType.MCQ,
                                2.0,
                                List.of(
                                                new QuestionRequest.OptionRequest(
                                                                "A", true),
                                                new QuestionRequest.OptionRequest(
                                                                "B", true),
                                                new QuestionRequest.OptionRequest(
                                                                "C", false),
                                                new QuestionRequest.OptionRequest(
                                                                "D", false)));

                assertInvalidQuestion(request);
        }

        @Test
        void createQuestionShouldRejectBlankOptionText() {

                QuestionRequest request = new QuestionRequest(
                                "What is Java?",
                                "Java",
                                "Basics",
                                Difficulty.EASY,
                                QuestionType.MCQ,
                                2.0,
                                List.of(
                                                new QuestionRequest.OptionRequest(
                                                                "", true),
                                                new QuestionRequest.OptionRequest(
                                                                "B", false),
                                                new QuestionRequest.OptionRequest(
                                                                "C", false),
                                                new QuestionRequest.OptionRequest(
                                                                "D", false)));

                assertInvalidQuestion(request);
        }

        @Test
        void teacherShouldUpdateOwnQuestion() {

                Question question = createExistingQuestion(teacher);

                List<QuestionOption> originalOptions = List.copyOf(question.getOptions());

                mockTeacherAuthentication();

                when(questionRepository.findById(1L))
                                .thenReturn(Optional.of(question));

                when(questionRepository.save(any(Question.class)))
                                .thenAnswer(
                                                invocation -> invocation.getArgument(0));

                QuestionResponse response = questionService.updateQuestion(
                                1L,
                                validQuestionRequest(),
                                authentication);

                assertNotNull(response);

                assertEquals(
                                validQuestionRequest().questionText(),
                                response.questionText());

                assertEquals(
                                "Inheritance",
                                response.topic());

                assertEquals(
                                4,
                                question.getOptions().size());

                // Editing must not remove existing option entities.
                for (int index = 0; index < 4; index++) {
                        assertSame(
                                        originalOptions.get(index),
                                        question.getOptions().get(index));
                }

                assertEquals(
                                "implements",
                                originalOptions.get(0).getOptionText());

                assertFalse(
                                originalOptions.get(0).isCorrect());

                assertEquals(
                                "extends",
                                originalOptions.get(1).getOptionText());

                assertTrue(
                                originalOptions.get(1).isCorrect());

                verify(attemptQuestionRepository)
                                .existsByQuestion_Id(1L);

                verify(questionRepository)
                                .save(question);
        }

        @Test
        void teacherShouldNotUpdateAnotherTeachersQuestion() {

                Question question = createExistingQuestion(teacher);

                when(authentication.getName())
                                .thenReturn("teacher2@example.com");

                doReturn(
                                List.of(
                                                new SimpleGrantedAuthority(
                                                                "ROLE_TEACHER")))
                                .when(authentication)
                                .getAuthorities();

                when(questionRepository.findById(1L))
                                .thenReturn(Optional.of(question));

                assertThrows(
                                AccessDeniedException.class,
                                () -> questionService.updateQuestion(
                                                1L,
                                                validQuestionRequest(),
                                                authentication));

                verify(attemptQuestionRepository, never())
                                .existsByQuestion_Id(any());

                verify(questionRepository, never())
                                .save(any(Question.class));
        }

        @Test
        void adminShouldUpdateAnotherTeachersQuestion() {

                Question question = createExistingQuestion(teacher);

                when(authentication.getName())
                                .thenReturn("admin@example.com");

                doReturn(
                                List.of(
                                                new SimpleGrantedAuthority(
                                                                "ROLE_ADMIN")))
                                .when(authentication)
                                .getAuthorities();

                when(questionRepository.findById(1L))
                                .thenReturn(Optional.of(question));

                when(questionRepository.save(any(Question.class)))
                                .thenAnswer(
                                                invocation -> invocation.getArgument(0));

                QuestionResponse response = questionService.updateQuestion(
                                1L,
                                validQuestionRequest(),
                                authentication);

                assertNotNull(response);

                assertEquals(
                                validQuestionRequest().questionText(),
                                response.questionText());

                verify(attemptQuestionRepository)
                                .existsByQuestion_Id(1L);

                verify(questionRepository)
                                .save(question);
        }

        @Test
        void teacherShouldEditTopicWhenQuestionHasAttempts() {

                Question question = createExistingQuestion(teacher);

                List<QuestionOption> originalOptions = List.copyOf(question.getOptions());

                mockTeacherAuthentication();

                when(questionRepository.findById(1L))
                                .thenReturn(Optional.of(question));

                when(attemptQuestionRepository.existsByQuestion_Id(1L))
                                .thenReturn(true);

                when(questionRepository.save(any(Question.class)))
                                .thenAnswer(
                                                invocation -> invocation.getArgument(0));

                QuestionRequest request = requestMatchingExistingQuestion(
                                question,
                                "Advanced Java Basics");

                QuestionResponse response = questionService.updateQuestion(
                                1L,
                                request,
                                authentication);

                assertEquals(
                                "Advanced Java Basics",
                                response.topic());

                assertEquals(
                                "Original question",
                                response.questionText());

                assertEquals(
                                2.0,
                                response.marks());

                // The original options must remain unchanged.
                for (int index = 0; index < 4; index++) {
                        assertSame(
                                        originalOptions.get(index),
                                        question.getOptions().get(index));
                }

                assertEquals(
                                "Option A",
                                originalOptions.get(0).getOptionText());

                assertTrue(
                                originalOptions.get(0).isCorrect());

                verify(questionRepository)
                                .save(question);
        }

        @Test
        void teacherShouldRejectAnswerChangesWhenQuestionHasAttempts() {

                Question question = createExistingQuestion(teacher);

                mockTeacherAuthentication();

                when(questionRepository.findById(1L))
                                .thenReturn(Optional.of(question));

                when(attemptQuestionRepository.existsByQuestion_Id(1L))
                                .thenReturn(true);

                // Same question details, but a different correct answer.
                QuestionRequest request = new QuestionRequest(
                                "Original question",
                                "Java",
                                "Basics",
                                Difficulty.EASY,
                                QuestionType.MCQ,
                                2.0,
                                List.of(
                                                new QuestionRequest.OptionRequest(
                                                                "Option A", false),
                                                new QuestionRequest.OptionRequest(
                                                                "Option B", true),
                                                new QuestionRequest.OptionRequest(
                                                                "Option C", false),
                                                new QuestionRequest.OptionRequest(
                                                                "Option D", false)));

                ResponseStatusException exception = assertThrows(
                                ResponseStatusException.class,
                                () -> questionService.updateQuestion(
                                                1L,
                                                request,
                                                authentication));

                assertEquals(
                                HttpStatus.CONFLICT,
                                exception.getStatusCode());

                // The original correct answer must remain intact.
                assertTrue(
                                question.getOptions().get(0).isCorrect());

                assertFalse(
                                question.getOptions().get(1).isCorrect());

                assertEquals(
                                "Basics",
                                question.getTopic());

                verify(questionRepository, never())
                                .save(any(Question.class));
        }

        @Test
        void studentQuestionsShouldNeverExposeCorrectAnswers() {

                Question question = createExistingQuestion(teacher);

                when(questionRepository.findByActiveTrue())
                                .thenReturn(List.of(question));

                List<StudentQuestionResponse> responses = questionService.getStudentQuestions();

                assertEquals(
                                1,
                                responses.size());

                StudentQuestionResponse studentQuestion = responses.get(0);

                assertEquals(
                                "Original question",
                                studentQuestion.questionText());

                assertEquals(
                                4,
                                studentQuestion.options().size());

                String[] recordFields = Arrays.stream(
                                StudentQuestionResponse.StudentOptionResponse.class
                                                .getRecordComponents())
                                .map(component -> component.getName())
                                .toArray(String[]::new);

                assertArrayEquals(
                                new String[] {
                                                "id",
                                                "optionText"
                                },
                                recordFields);
        }
}
