package com.dissertation.order.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class HealthMetrics {
    private String serviceId;
    private String timestamp;
    private Metrics metrics;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Metrics {
        private double latencyP99Ms;
        private double latencyP95Ms;
        private double latencyP50Ms;
        private double errorRatePct;
        private double throughputRps;
        private double cpuUsagePct;
        private double memoryUsagePct;
        private int activeThreads;
        private String circuitBreakerState;
    }

    public static HealthMetrics create(String serviceId, double p99, double p95, double p50,
                                        double errorRate, double throughput, double cpu,
                                        double memory, int threads, String cbState) {
        return HealthMetrics.builder()
                .serviceId(serviceId)
                .timestamp(Instant.now().toString())
                .metrics(Metrics.builder()
                        .latencyP99Ms(p99)
                        .latencyP95Ms(p95)
                        .latencyP50Ms(p50)
                        .errorRatePct(errorRate)
                        .throughputRps(throughput)
                        .cpuUsagePct(cpu)
                        .memoryUsagePct(memory)
                        .activeThreads(threads)
                        .circuitBreakerState(cbState)
                        .build())
                .build();
    }
}
