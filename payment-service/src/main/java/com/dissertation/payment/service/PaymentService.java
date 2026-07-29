package com.dissertation.payment.service;

import com.dissertation.payment.kafka.TelemetryProducer;
import com.dissertation.payment.model.PaymentRequest;
import com.dissertation.payment.model.PaymentResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class PaymentService {
    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);
    private final TelemetryProducer telemetryProducer;
    private final Map<String, PaymentResponse> payments = new ConcurrentHashMap<>();

    public PaymentService(TelemetryProducer telemetryProducer) {
        this.telemetryProducer = telemetryProducer;
    }

    public PaymentResponse processPayment(PaymentRequest request) {
        long start = System.currentTimeMillis();
        boolean isError = false;
        try {
            // Simulate payment processing (50-150ms)
            Thread.sleep((long) (50 + Math.random() * 100));

            // Simulate occasional failures (2% chance)
            if (Math.random() < 0.02) {
                isError = true;
                return new PaymentResponse(null, request.getOrderId(), request.getAmount(), "FAILED", Instant.now().toString());
            }

            PaymentResponse response = new PaymentResponse(
                UUID.randomUUID().toString(), request.getOrderId(),
                request.getAmount(), "COMPLETED", Instant.now().toString()
            );
            payments.put(response.getPaymentId(), response);
            log.info("Payment processed: {} for order {}", response.getPaymentId(), request.getOrderId());
            return response;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            isError = true;
            return new PaymentResponse(null, request.getOrderId(), request.getAmount(), "FAILED", Instant.now().toString());
        } finally {
            telemetryProducer.recordRequest(System.currentTimeMillis() - start, isError);
        }
    }
}
