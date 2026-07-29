package com.dissertation.notification.model;
import lombok.AllArgsConstructor; import lombok.Builder; import lombok.Data; import lombok.NoArgsConstructor;
import java.time.Instant;
@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class HealthMetrics {
    private String serviceId; private String timestamp; private Metrics metrics;
    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class Metrics {
        private double latencyP99Ms; private double latencyP95Ms; private double latencyP50Ms;
        private double errorRatePct; private double throughputRps; private double cpuUsagePct;
        private double memoryUsagePct; private int activeThreads; private String circuitBreakerState;
    }
    public static HealthMetrics create(String sId, double p99, double p95, double p50, double err, double tp, double cpu, double mem, int thr, String cb) {
        return HealthMetrics.builder().serviceId(sId).timestamp(Instant.now().toString())
            .metrics(Metrics.builder().latencyP99Ms(p99).latencyP95Ms(p95).latencyP50Ms(p50).errorRatePct(err).throughputRps(tp).cpuUsagePct(cpu).memoryUsagePct(mem).activeThreads(thr).circuitBreakerState(cb).build()).build();
    }
}
