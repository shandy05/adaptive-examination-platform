
package com.examplatform.event;

import com.examplatform.dto.notification.ExamNotification;

public record ExamStatusChangedEvent(
        ExamNotification notification) {
}
