package com.dissertation.shipping.service;
import com.dissertation.shipping.kafka.TelemetryProducer;
import com.dissertation.shipping.model.ShippingRequest;
import com.dissertation.shipping.model.ShippingResponse;
import org.slf4j.Logger; import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import java.time.LocalDate; import java.util.Map; import java.util.UUID; import java.util.concurrent.ConcurrentHashMap;

@Service
public class ShippingService {
    private static final Logger log = LoggerFactory.getLogger(ShippingService.class);
    private final TelemetryProducer telemetryProducer;
    private final Map<String, ShippingResponse> shipments = new ConcurrentHashMap<>();
    public ShippingService(TelemetryProducer telemetryProducer) { this.telemetryProducer = telemetryProducer; }

    public ShippingResponse initiateShipping(ShippingRequest request) {
        long start = System.currentTimeMillis(); boolean isError = false;
        try {
            Thread.sleep((long) (30 + Math.random() * 70)); // Simulate 30-100ms
            String trackingId = "TRACK-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
            String delivery = LocalDate.now().plusDays(3 + (int)(Math.random() * 5)).toString();
            ShippingResponse response = new ShippingResponse(trackingId, request.getOrderId(), "SHIPPED", delivery);
            shipments.put(trackingId, response);
            log.info("Shipping initiated: {} for order {}", trackingId, request.getOrderId());
            return response;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt(); isError = true;
            return new ShippingResponse(null, request.getOrderId(), "FAILED", null);
        } finally { telemetryProducer.recordRequest(System.currentTimeMillis() - start, isError); }
    }
}
