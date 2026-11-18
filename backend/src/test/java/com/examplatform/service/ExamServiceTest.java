
package com.examplatform.service;

import com.examplatform.dto.exam.ExamRequest;
import com.examplatform.dto.exam.ExamResponse;
import com.examplatform.entity.AppUser;
import com.examplatform.entity.Exam;
import com.examplatform.enums.ExamStatus;
import com.examplatform.enums.QuestionSelectionMode;
import com.examplatform.enums.Role;
import com.examplatform.repository.ExamRepository;
import com.examplatform.repository.UserRepository;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ExamServiceTest {

        @Mock
        private ExamRepository examRepository;

        @Mock
        private UserRepository userRepository;

        @Mock
        private Authentication authentication;

        @InjectMocks
        private ExamService examService;

        private AppUser teacher;

        @BeforeEach
        void setUp() {
                teacher = createUser(
                                "Test Teacher",
                                "teacher@example.com",
                                Role.TEACHER);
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

        private ExamRequest validExamRequest() {

                return new ExamRequest(
                                "Java Programming Assessment",
                                "Assessment covering Java fundamentals",
                                "Java",
                                60,
                                100.0,
                                LocalDateTime.of(2027, 1, 10, 10, 0),
                                LocalDateTime.of(2027, 1, 10, 12, 0),
                                QuestionSelectionMode.FIXED,
                                null);
        }

        @Test
        void createExamShouldSaveValidExam() {

                when(authentication.getName())
                                .thenReturn("teacher@example.com");

                when(userRepository.findByEmailIgnoreCase(
                                "teacher@example.com"))
                                .thenReturn(Optional.of(teacher));

                when(examRepository.save(any(Exam.class)))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                ExamResponse response = examService.createExam(
                                validExamRequest(),
                                authentication);

                assertNotNull(response);
                assertEquals(
                                "Java Programming Assessment",
                                response.title());
                assertEquals("Java", response.subject());
                assertEquals(60, response.durationMinutes());
                assertEquals(100.0, response.totalMarks());
                assertEquals(ExamStatus.DRAFT, response.status());
                assertEquals(QuestionSelectionMode.FIXED, response.selectionMode());
                assertNull(response.adaptiveQuestionCount());
                assertEquals(
                                "teacher@example.com",
                                response.createdBy());

                verify(examRepository).save(any(Exam.class));
        }

        @Test
        void createAdaptiveExamShouldSaveAdaptiveConfiguration() {

                when(authentication.getName())
                                .thenReturn("teacher@example.com");

                when(userRepository.findByEmailIgnoreCase(
                                "teacher@example.com"))
                                .thenReturn(Optional.of(teacher));

                when(examRepository.save(any(Exam.class)))
                                .thenAnswer(invocation -> invocation.getArgument(0));

                ExamRequest request = new ExamRequest(
                                "Adaptive Java Assessment",
                                "Adaptive programming examination",
                                "Java",
                                60,
                                100.0,
                                LocalDateTime.of(2027, 1, 10, 10, 0),
                                LocalDateTime.of(2027, 1, 10, 12, 0),
                                QuestionSelectionMode.ADAPTIVE,
                                10);

                ExamResponse response = examService.createExam(
                                request,
                                authentication);

                assertEquals(
                                QuestionSelectionMode.ADAPTIVE,
                                response.selectionMode());

                assertEquals(10, response.adaptiveQuestionCount());

                verify(examRepository).save(any(Exam.class));
        }

        @Test
        void createAdaptiveExamShouldRejectMissingQuestionCount() {

                ExamRequest request = new ExamRequest(
                                "Adaptive Java Assessment",
                                "Description",
                                "Java",
                                60,
                                100.0,
                                LocalDateTime.of(2027, 1, 10, 10, 0),
                                LocalDateTime.of(2027, 1, 10, 12, 0),
                                QuestionSelectionMode.ADAPTIVE,
                                null);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> examService.createExam(request, authentication));

                verify(examRepository, never()).save(any(Exam.class));
        }

        @Test
        void createAdaptiveExamShouldRejectZeroQuestionCount() {

                ExamRequest request = new ExamRequest(
                                "Adaptive Java Assessment",
                                "Description",
                                "Java",
                                60,
                                100.0,
                                LocalDateTime.of(2027, 1, 10, 10, 0),
                                LocalDateTime.of(2027, 1, 10, 12, 0),
                                QuestionSelectionMode.ADAPTIVE,
                                0);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> examService.createExam(request, authentication));

                verify(examRepository, never()).save(any(Exam.class));
        }

        @Test
        void createFixedExamShouldRejectAdaptiveQuestionCount() {

                ExamRequest request = new ExamRequest(
                                "Java Assessment",
                                "Description",
                                "Java",
                                60,
                                100.0,
                                LocalDateTime.of(2027, 1, 10, 10, 0),
                                LocalDateTime.of(2027, 1, 10, 12, 0),
                                QuestionSelectionMode.FIXED,
                                10);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> examService.createExam(request, authentication));

                verify(examRepository, never()).save(any(Exam.class));
        }

        @Test
        void createExamShouldRejectBlankTitle() {

                ExamRequest request = new ExamRequest(
                                " ",
                                "Description",
                                "Java",
                                60,
                                100.0,
                                LocalDateTime.of(2027, 1, 10, 10, 0),
                                LocalDateTime.of(2027, 1, 10, 12, 0),
                                QuestionSelectionMode.FIXED,
                                null);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> examService.createExam(request, authentication));

                verify(examRepository, never()).save(any(Exam.class));
        }

        @Test
        void createExamShouldRejectInvalidDuration() {

                ExamRequest request = new ExamRequest(
                                "Java Assessment",
                                "Description",
                                "Java",
                                0,
                                100.0,
                                LocalDateTime.of(2027, 1, 10, 10, 0),
                                LocalDateTime.of(2027, 1, 10, 12, 0),
                                QuestionSelectionMode.FIXED,
                                null);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> examService.createExam(request, authentication));

                verify(examRepository, never()).save(any(Exam.class));
        }

        @Test
        void createExamShouldRejectInvalidTotalMarks() {

                ExamRequest request = new ExamRequest(
                                "Java Assessment",
                                "Description",
                                "Java",
                                60,
                                -10.0,
                                LocalDateTime.of(2027, 1, 10, 10, 0),
                                LocalDateTime.of(2027, 1, 10, 12, 0),
                                QuestionSelectionMode.FIXED,
                                null);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> examService.createExam(request, authentication));

                verify(examRepository, never()).save(any(Exam.class));
        }

        @Test
        void createExamShouldRejectEndTimeBeforeStartTime() {

                ExamRequest request = new ExamRequest(
                                "Java Assessment",
                                "Description",
                                "Java",
                                60,
                                100.0,
                                LocalDateTime.of(2027, 1, 10, 12, 0),
                                LocalDateTime.of(2027, 1, 10, 10, 0),
                                QuestionSelectionMode.FIXED,
                                null);

                assertThrows(
                                IllegalArgumentException.class,
                                () -> examService.createExam(request, authentication));

                verify(examRepository, never()).save(any(Exam.class));
        }

        @Test
        void getMyExamsShouldReturnTeachersExams() {

                when(authentication.getName())
                                .thenReturn("teacher@example.com");

                when(userRepository.findByEmailIgnoreCase(
                                "teacher@example.com"))
                                .thenReturn(Optional.of(teacher));

                Exam exam = new Exam();
                exam.setTitle("Java Assessment");
                exam.setDescription("Java test");
                exam.setSubject("Java");
                exam.setDurationMinutes(60);
                exam.setTotalMarks(100);
                exam.setStartTime(
                                LocalDateTime.of(2027, 1, 10, 10, 0));
                exam.setEndTime(
                                LocalDateTime.of(2027, 1, 10, 12, 0));
                exam.setStatus(ExamStatus.DRAFT);
                exam.setCreatedBy(teacher);

                when(examRepository.findByCreatedById(teacher.getId()))
                                .thenReturn(List.of(exam));

                List<ExamResponse> responses = examService.getMyExams(authentication);

                assertEquals(1, responses.size());
                assertEquals("Java Assessment", responses.get(0).title());
                assertEquals(
                                QuestionSelectionMode.FIXED,
                                responses.get(0).selectionMode());
                assertNull(responses.get(0).adaptiveQuestionCount());
                assertEquals(
                                "teacher@example.com",
                                responses.get(0).createdBy());
        }

        @Test
        void nonAdminShouldNotViewAllExams() {

                when(authentication.getAuthorities())
                                .thenReturn(List.of());

                assertThrows(
                                AccessDeniedException.class,
                                () -> examService.getAllExams(authentication));

                verify(examRepository, never()).findAll();
        }
}
