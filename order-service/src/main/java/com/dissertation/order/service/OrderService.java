package com.dissertation.order.service;

import com.dissertation.order.kafka.TelemetryProducer;
import com.dissertation.order.model.Order;
import com.dissertation.order.model.OrderRequest;
import com.dissertation.order.model.OrderStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class OrderService {

    private static final Logger log = LoggerFactory.getLogger(OrderService.class);

    private final WebClient.Builder webClientBuilder;
    private final TelemetryProducer telemetryProducer;
    private final Map<String, Order> orders = new ConcurrentHashMap<>();

    @Value("${payment.service.url:http://localhost:8082}")
    private String paymentServiceUrl;

    @Value("${inventory.service.url:http://localhost:8083}")
    private String inventoryServiceUrl;

    @Value("${shipping.service.url:http://localhost:8084}")
    private String shippingServiceUrl;

    public OrderService(WebClient.Builder webClientBuilder, TelemetryProducer telemetryProducer) {
        this.webClientBuilder = webClientBuilder;
        this.telemetryProducer = telemetryProducer;
    }

    public Order createOrder(OrderRequest request) {
        long start = System.currentTimeMillis();
        boolean isError = false;

        try {
            // 1. Create the order
            Order order = Order.create(request.getCustomerId(), request.getProductId(),
                                        request.getQuantity(), 29.99);
            orders.put(order.getOrderId(), order);
            log.info("Order created: {}", order.getOrderId());

            // 2. Check inventory
            try {
                Boolean available = webClientBuilder.build()
                    .get()
                    .uri(inventoryServiceUrl + "/api/inventory/check/" + request.getProductId()
                         + "?quantity=" + request.getQuantity())
                    .retrieve()
                    .bodyToMono(Boolean.class)
                    .block();

                if (Boolean.TRUE.equals(available)) {
                    order.setStatus(OrderStatus.INVENTORY_RESERVED);
                    log.info("Inventory reserved for order: {}", order.getOrderId());
                } else {
                    order.setStatus(OrderStatus.FAILED);
                    log.warn("Insufficient inventory for order: {}", order.getOrderId());
                    isError = true;
                    return order;
                }
            } catch (Exception e) {
                log.error("Inventory service call failed: {}", e.getMessage());
                order.setStatus(OrderStatus.FAILED);
                isError = true;
                return order;
            }

            // 3. Process payment
            try {
                String paymentResult = webClientBuilder.build()
                    .post()
                    .uri(paymentServiceUrl + "/api/payments/process")
                    .bodyValue(Map.of(
                        "orderId", order.getOrderId(),
                        "amount", order.getTotalAmount()
                    ))
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();

                order.setStatus(OrderStatus.PAYMENT_PROCESSED);
                log.info("Payment processed for order: {}", order.getOrderId());
            } catch (Exception e) {
                log.error("Payment service call failed: {}", e.getMessage());
                order.setStatus(OrderStatus.FAILED);
                isError = true;
                return order;
            }

            // 4. Initiate shipping
            try {
                webClientBuilder.build()
                    .post()
                    .uri(shippingServiceUrl + "/api/shipping/initiate")
                    .bodyValue(Map.of(
                        "orderId", order.getOrderId(),
                        "productId", order.getProductId(),
                        "quantity", order.getQuantity()
                    ))
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();

                order.setStatus(OrderStatus.COMPLETED);
                log.info("Order completed: {}", order.getOrderId());
            } catch (Exception e) {
                log.error("Shipping service call failed: {}", e.getMessage());
                order.setStatus(OrderStatus.SHIPPING_INITIATED);
            }

            return order;

        } finally {
            long latency = System.currentTimeMillis() - start;
            telemetryProducer.recordRequest(latency, isError);
        }
    }

    public Order getOrder(String orderId) {
        return orders.get(orderId);
    }

    public Map<String, Order> getAllOrders() {
        return orders;
    }
}
