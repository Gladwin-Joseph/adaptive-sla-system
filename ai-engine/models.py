"""Pydantic models for type safety."""
from pydantic import BaseModel
from typing import List, Optional


class MetricsData(BaseModel):
    latencyP99Ms: float = 0.0
    latencyP95Ms: float = 0.0
    latencyP50Ms: float = 0.0
    errorRatePct: float = 0.0
    throughputRps: float = 0.0
    cpuUsagePct: float = 0.0
    memoryUsagePct: float = 0.0
    activeThreads: int = 0
    circuitBreakerState: str = "CLOSED"


class HealthMetrics(BaseModel):
    serviceId: str
    timestamp: str
    metrics: MetricsData


class AnomalyEvent(BaseModel):
    serviceId: str
    timestamp: str
    severity: str  # WARNING or CRITICAL
    modelsTriggered: List[str]
    isolationForestScore: float
    lstmReconstructionError: float
    metrics: dict
    contributingFeatures: List[str]
    modelVersion: str
