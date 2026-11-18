
package com.examplatform.event;

import com.examplatform.dto.notification.ExamSubmissionNotification;

public record ExamSubmissionEvent(
        ExamSubmissionNotification notification) {
}
