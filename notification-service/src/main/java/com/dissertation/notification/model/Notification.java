package com.dissertation.notification.model;
import lombok.AllArgsConstructor; import lombok.Data; import lombok.NoArgsConstructor;
import java.time.Instant;
@Data @NoArgsConstructor @AllArgsConstructor
public class Notification {
    private String notificationId; private String orderId; private String type;
    private String message; private String status; private String timestamp;
}
