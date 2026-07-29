package com.dissertation.notification.controller;
import com.dissertation.notification.model.Notification;
import com.dissertation.notification.service.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List; import java.util.Map;

@RestController @RequestMapping("/api/notifications")
public class NotificationController {
    private final NotificationService notificationService;
    public NotificationController(NotificationService notificationService) { this.notificationService = notificationService; }

    @PostMapping("/send")
    public ResponseEntity<Notification> send(@RequestBody Map<String, String> request) {
        return ResponseEntity.ok(notificationService.sendNotification(
            request.get("orderId"), request.get("type"), request.get("message")));
    }

    @GetMapping
    public ResponseEntity<List<Notification>> getAll() { return ResponseEntity.ok(notificationService.getAllNotifications()); }

    @GetMapping("/health")
    public ResponseEntity<String> health() { return ResponseEntity.ok("Notification Service is running"); }
}
