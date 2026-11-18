
package com.examplatform.dto.analytics;

public record ExamAnalyticsResponse(
        Long examId,
        String examTitle,
        String subject,
        double totalMarks,
        double passPercentage,
        long assignedStudents,
        long totalAttempts,
        long completedAttempts,
        long submittedAttempts,
        long expiredAttempts,
        long inProgressAttempts,
        long passedAttempts,
        long failedAttempts,
        double participationRate,
        double completionRate,
        double averageScore,
        double averagePercentage,
        double highestScore,
        double lowestScore) {
}
