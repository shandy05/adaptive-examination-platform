
package com.examplatform.dto.assignment;

import com.examplatform.enums.ExamStatus;

import java.time.LocalDateTime;

public record ExamAssignmentResponse(

                Long assignmentId,
                Long examId,
                String examTitle,

                Long studentId,
                String studentName,
                String studentEmail,

                Long assignedById,
                String assignedByName,

                LocalDateTime assignedAt,
                boolean active,

                String examSubject,
                ExamStatus examStatus,
                LocalDateTime startTime,
                LocalDateTime endTime,
                int durationMinutes,
                double totalMarks

) {
}
