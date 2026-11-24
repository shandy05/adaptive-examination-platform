package com.examplatform.service;

import com.examplatform.dto.DashboardStatsResponse;
import com.examplatform.enums.ExamStatus;
import com.examplatform.enums.Role;
import com.examplatform.repository.ExamRepository;
import com.examplatform.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class DashboardStatsService {

    private final UserRepository userRepository;
    private final ExamRepository examRepository;

    public DashboardStatsService(
            UserRepository userRepository,
            ExamRepository examRepository) {

        this.userRepository = userRepository;
        this.examRepository = examRepository;
    }

    public DashboardStatsResponse getDashboardStats() {

        long totalUsers = userRepository.count();

        long totalExams = examRepository.count();

        long totalStudents = userRepository.countByRole(Role.STUDENT);

        long activeExams = examRepository.countByStatus(ExamStatus.LIVE);

        return new DashboardStatsResponse(
                totalUsers,
                totalExams,
                totalStudents,
                activeExams);
    }
}