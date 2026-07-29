package com.dissertation.order.kafka;

import com.dissertation.order.model.HealthMetrics;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.lang.management.ManagementFactory;
import java.lang.management.MemoryMXBean;
import java.lang.management.ThreadMXBean;

@Component
public class TelemetryProducer {

    private static final Logger log = LoggerFactory.getLogger(TelemetryProducer.class);
    private static final String TOPIC = "service-health-metrics";

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private final MeterRegistry meterRegistry;

    @Value("${spring.application.name}")
    private String serviceName;

    private long requestCount = 0;
    private long errorCount = 0;
    private long lastRequestCount = 0;
    private long lastCheckTime = System.currentTimeMillis();

    public TelemetryProducer(KafkaTemplate<String, String> kafkaTemplate,
                              ObjectMapper objectMapper,
                              MeterRegistry meterRegistry) {
        this.kafkaTemplate = kafkaTemplate;
        this.objectMapper = objectMapper;
        this.meterRegistry = meterRegistry;
    }

    // Called by the controller to track requests
    public void recordRequest(long latencyMs, boolean isError) {
        requestCount++;
        if (isError) errorCount++;
    }

    // Sends health metrics to Kafka every 5 seconds
    @Scheduled(fixedRate = 5000)
    public void publishMetrics() {
        try {
            long now = System.currentTimeMillis();
            double elapsed = (now - lastCheckTime) / 1000.0;
            double throughput = (requestCount - lastRequestCount) / Math.max(elapsed, 1);
            double errorRate = requestCount > 0 ? (errorCount * 100.0 / requestCount) : 0;

            // Get JVM metrics
            MemoryMXBean memBean = ManagementFactory.getMemoryMXBean();
            ThreadMXBean threadBean = ManagementFactory.getThreadMXBean();
            double memUsed = memBean.getHeapMemoryUsage().getUsed();
            double memMax = memBean.getHeapMemoryUsage().getMax();
            double memPct = (memUsed / Math.max(memMax, 1)) * 100;
            int threads = threadBean.getThreadCount();

            // Get CPU (approximate via OS bean)
            com.sun.management.OperatingSystemMXBean osBean =
                (com.sun.management.OperatingSystemMXBean) ManagementFactory.getOperatingSystemMXBean();
            double cpuPct = osBean.getProcessCpuLoad() * 100;

            // Get latency from Micrometer timers
            double p99 = getTimerPercentile(0.99);
            double p95 = getTimerPercentile(0.95);
            double p50 = getTimerPercentile(0.50);

            HealthMetrics metrics = HealthMetrics.create(
                serviceName, p99, p95, p50, errorRate, throughput,
                cpuPct, memPct, threads, "CLOSED"
            );

            String json = objectMapper.writeValueAsString(metrics);
            kafkaTemplate.send(TOPIC, serviceName, json);
            log.debug("Published telemetry for {}: p99={}ms, cpu={}%, throughput={} rps",
                      serviceName, String.format("%.1f", p99),
                      String.format("%.1f", cpuPct), String.format("%.1f", throughput));

            lastRequestCount = requestCount;
            lastCheckTime = now;

        } catch (JsonProcessingException e) {
            log.error("Failed to serialise health metrics", e);
        }
    }

    private double getTimerPercentile(double percentile) {
        try {
            Timer timer = meterRegistry.find("http.server.requests").timer();
            if (timer != null && timer.count() > 0) {
                return timer.percentile(percentile, java.util.concurrent.TimeUnit.MILLISECONDS);
            }
        } catch (Exception e) {
            // Timer not available yet
        }
        return 0.0;
    }
}
