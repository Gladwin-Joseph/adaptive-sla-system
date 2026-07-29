package com.dissertation.inventory.service;

import com.dissertation.inventory.kafka.TelemetryProducer;
import com.dissertation.inventory.model.InventoryItem;
import org.slf4j.Logger; import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import jakarta.annotation.PostConstruct;
import java.util.Map; import java.util.concurrent.ConcurrentHashMap;

@Service
public class InventoryService {
    private static final Logger log = LoggerFactory.getLogger(InventoryService.class);
    private final TelemetryProducer telemetryProducer;
    private final Map<String, InventoryItem> inventory = new ConcurrentHashMap<>();

    public InventoryService(TelemetryProducer telemetryProducer) { this.telemetryProducer = telemetryProducer; }

    @PostConstruct
    public void initStock() {
        inventory.put("PROD-001", new InventoryItem("PROD-001", "Wireless Headphones", 100, 29.99));
        inventory.put("PROD-002", new InventoryItem("PROD-002", "USB-C Hub", 50, 49.99));
        inventory.put("PROD-003", new InventoryItem("PROD-003", "Mechanical Keyboard", 75, 89.99));
        inventory.put("PROD-004", new InventoryItem("PROD-004", "Laptop Stand", 200, 39.99));
        inventory.put("PROD-005", new InventoryItem("PROD-005", "Webcam HD", 150, 59.99));
        log.info("Inventory initialised with {} products", inventory.size());
    }

    public boolean checkAvailability(String productId, int quantity) {
        long start = System.currentTimeMillis();
        boolean isError = false;
        try {
            // Simulate DB lookup (10-50ms)
            Thread.sleep((long) (10 + Math.random() * 40));
            InventoryItem item = inventory.get(productId);
            if (item == null) { isError = true; return false; }
            return item.getQuantity() >= quantity;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt(); isError = true; return false;
        } finally {
            telemetryProducer.recordRequest(System.currentTimeMillis() - start, isError);
        }
    }

    public boolean reserveStock(String productId, int quantity) {
        long start = System.currentTimeMillis();
        boolean isError = false;
        try {
            InventoryItem item = inventory.get(productId);
            if (item == null || item.getQuantity() < quantity) { isError = true; return false; }
            item.setQuantity(item.getQuantity() - quantity);
            log.info("Reserved {} of {} (remaining: {})", quantity, productId, item.getQuantity());
            return true;
        } finally {
            telemetryProducer.recordRequest(System.currentTimeMillis() - start, isError);
        }
    }

    public Map<String, InventoryItem> getAllInventory() { return inventory; }
}
