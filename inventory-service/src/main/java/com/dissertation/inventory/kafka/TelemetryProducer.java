package com.dissertation.inventory.kafka;

import com.dissertation.inventory.model.HealthMetrics;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger; import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value; import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled; import org.springframework.stereotype.Component;
import java.lang.management.ManagementFactory;

@Component
public class TelemetryProducer {
    private static final Logger log = LoggerFactory.getLogger(TelemetryProducer.class);
    private final KafkaTemplate<String, String> kafkaTemplate; private final ObjectMapper objectMapper;
    @Value("${spring.application.name}") private String serviceName;
    private long requestCount = 0, errorCount = 0, lastRequestCount = 0; private long lastCheckTime = System.currentTimeMillis();

    public TelemetryProducer(KafkaTemplate<String, String> kafkaTemplate, ObjectMapper objectMapper) {
        this.kafkaTemplate = kafkaTemplate; this.objectMapper = objectMapper;
    }
    public void recordRequest(long latencyMs, boolean isError) { requestCount++; if (isError) errorCount++; }

    @Scheduled(fixedRate = 5000)
    public void publishMetrics() {
        try {
            long now = System.currentTimeMillis(); double elapsed = (now - lastCheckTime) / 1000.0;
            double throughput = (requestCount - lastRequestCount) / Math.max(elapsed, 1);
            double errorRate = requestCount > 0 ? (errorCount * 100.0 / requestCount) : 0;
            var memBean = ManagementFactory.getMemoryMXBean(); var threadBean = ManagementFactory.getThreadMXBean();
            double memPct = (memBean.getHeapMemoryUsage().getUsed() * 100.0) / Math.max(memBean.getHeapMemoryUsage().getMax(), 1);
            var osBean = (com.sun.management.OperatingSystemMXBean) ManagementFactory.getOperatingSystemMXBean();
            HealthMetrics m = HealthMetrics.create(serviceName, 0, 0, 0, errorRate, throughput, osBean.getProcessCpuLoad()*100, memPct, threadBean.getThreadCount(), "CLOSED");
            kafkaTemplate.send("service-health-metrics", serviceName, objectMapper.writeValueAsString(m));
            lastRequestCount = requestCount; lastCheckTime = now;
        } catch (Exception e) { log.error("Failed to publish metrics", e); }
    }
}
