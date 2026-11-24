package com.examplatform.dto;

public class DashboardStatsResponse {

    private final long totalUsers;
    private final long totalExams;
    private final long totalStudents;
    private final long activeExams;

    public DashboardStatsResponse(
            long totalUsers,
            long totalExams,
            long totalStudents,
            long activeExams) {

        this.totalUsers = totalUsers;
        this.totalExams = totalExams;
        this.totalStudents = totalStudents;
        this.activeExams = activeExams;
    }

    public long getTotalUsers() {
        return totalUsers;
    }

    public long getTotalExams() {
        return totalExams;
    }

    public long getTotalStudents() {
        return totalStudents;
    }

    public long getActiveExams() {
        return activeExams;
    }
}