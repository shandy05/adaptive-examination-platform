-- ExamSphere Database Migration V4
-- Enforce one attempt per student per examination.

ALTER TABLE exam_attempts
ADD CONSTRAINT uq_exam_attempts_exam_student
UNIQUE (exam_id, student_id);
