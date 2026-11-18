
package com.examplatform.dto.assignment;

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
        boolean active

) {
}
