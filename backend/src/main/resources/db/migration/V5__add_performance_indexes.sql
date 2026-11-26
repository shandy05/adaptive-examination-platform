
-- ExamSphere Database Migration V5
-- Add targeted performance indexes for frequently used queries.
--
-- Existing primary key and unique constraint indexes are retained.
-- This migration adds only supporting indexes that are not
-- already covered by their leading columns.

-- 1. Case-insensitive authentication lookups.
-- Spring Data JPA IgnoreCase queries commonly use UPPER().
CREATE INDEX idx_users_email_upper
ON users (UPPER(email));

-- 2. Active question selection by subject and difficulty.
CREATE INDEX idx_questions_active_subject_difficulty
ON questions (UPPER(subject), difficulty)
WHERE active = TRUE;

-- 3. Student examination assignments.
-- Supports lookups by student_id and student_id + active.
CREATE INDEX idx_exam_assignments_student_active
ON exam_assignments (student_id, active);

-- 4. Student attempt history.
CREATE INDEX idx_exam_attempts_student
ON exam_attempts (student_id);

-- 5. Expired attempt detection.
CREATE INDEX idx_exam_attempts_status_deadline
ON exam_attempts (status, deadline_at);

-- 6. Scheduled examinations reaching their start time.
CREATE INDEX idx_exams_status_start
ON exams (status, start_time);

-- 7. Live examinations reaching their end time.
CREATE INDEX idx_exams_status_end
ON exams (status, end_time);

-- 8. Teacher examination listing and status filtering.
CREATE INDEX idx_exams_created_by_status
ON exams (created_by, status);

-- 9. Question allocation rules for an examination.
CREATE INDEX idx_exam_question_rules_exam
ON exam_question_rules (exam_id);

-- 10. Multiple-choice options belonging to a question.
CREATE INDEX idx_question_options_question
ON question_options (question_id);
