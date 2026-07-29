package com.dissertation.notification.service;
import com.dissertation.notification.kafka.TelemetryProducer;
import com.dissertation.notification.model.Notification;
import org.slf4j.Logger; import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import java.time.Instant; import java.util.ArrayList; import java.util.List; import java.util.UUID;

@Service
public class NotificationService {
    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private final TelemetryProducer telemetryProducer;
    private final List<Notification> notifications = new ArrayList<>();
    public NotificationService(TelemetryProducer telemetryProducer) { this.telemetryProducer = telemetryProducer; }

    public Notification sendNotification(String orderId, String type, String message) {
        long start = System.currentTimeMillis(); boolean isError = false;
        try {
            Thread.sleep((long) (20 + Math.random() * 30)); // Simulate 20-50ms
            Notification notif = new Notification(
                UUID.randomUUID().toString(), orderId, type, message, "SENT", Instant.now().toString()
            );
            notifications.add(notif);
            log.info("Notification sent: {} for order {} - {}", type, orderId, message);
            return notif;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt(); isError = true;
            return new Notification(null, orderId, type, message, "FAILED", Instant.now().toString());
        } finally { telemetryProducer.recordRequest(System.currentTimeMillis() - start, isError); }
    }

    public List<Notification> getAllNotifications() { return notifications; }
}
