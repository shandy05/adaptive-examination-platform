
package com.examplatform.event;

import com.examplatform.dto.notification.ExamProgressNotification;

public record ExamProgressEvent(
        ExamProgressNotification notification) {
}
