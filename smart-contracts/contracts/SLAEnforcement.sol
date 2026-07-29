// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./SLARegistry.sol";

/**
 * @title SLAEnforcement
 * @dev Records SLA violations immutably and triggers penalties.
 * This is the core blockchain enforcement layer of the MAPE-K loop.
 */
contract SLAEnforcement {
    SLARegistry public registry;
    address public oracleAddress;

    struct Violation {
        bytes32 slaId;
        string serviceId;
        string severity;          // "WARNING" or "CRITICAL"
        uint256 latencyMs;
        uint256 errorRateBps;
        string aiModelVersion;
        uint256 aiConfidenceScore; // basis points (9500 = 95%)
        string[] modelsTriggered;
        uint256 timestamp;
        uint256 blockNumber;
    }

    // All violations stored
    Violation[] public violations;

    // serviceId => violation count
    mapping(string => uint256) public violationCounts;

    // serviceId => critical violation count in last hour
    mapping(string => uint256) public recentCriticalCount;
    mapping(string => uint256) public lastResetTimestamp;

    // Penalty threshold: 3 CRITICAL violations triggers penalty
    uint256 public constant PENALTY_THRESHOLD = 3;
    uint256 public constant RESET_WINDOW = 3600; // 1 hour in seconds

    // Events
    event ViolationRecorded(
        uint256 indexed violationId,
        string serviceId,
        string severity,
        uint256 latencyMs,
        uint256 errorRateBps,
        uint256 timestamp
    );

    event PenaltyTriggered(
        string serviceId,
        uint256 criticalCount,
        string action,
        uint256 timestamp
    );

    modifier onlyOracle() {
        require(msg.sender == oracleAddress, "Only oracle can report violations");
        _;
    }

    constructor(address _registryAddress, address _oracleAddress) {
        registry = SLARegistry(_registryAddress);
        oracleAddress = _oracleAddress;
    }

    function reportViolation(
        string memory _serviceId,
        string memory _severity,
        uint256 _latencyMs,
        uint256 _errorRateBps,
        string memory _aiModelVersion,
        uint256 _aiConfidenceScore,
        string[] memory _modelsTriggered
    ) external onlyOracle returns (uint256) {
        // Create violation record
        Violation memory v;
        v.slaId = keccak256(abi.encodePacked(_serviceId));
        v.serviceId = _serviceId;
        v.severity = _severity;
        v.latencyMs = _latencyMs;
        v.errorRateBps = _errorRateBps;
        v.aiModelVersion = _aiModelVersion;
        v.aiConfidenceScore = _aiConfidenceScore;
        v.modelsTriggered = _modelsTriggered;
        v.timestamp = block.timestamp;
        v.blockNumber = block.number;

        violations.push(v);
        uint256 violationId = violations.length - 1;

        // Increment counters
        violationCounts[_serviceId]++;

        emit ViolationRecorded(
            violationId, _serviceId, _severity,
            _latencyMs, _errorRateBps, block.timestamp
        );

        // Check for penalty (CRITICAL violations only)
        if (keccak256(bytes(_severity)) == keccak256(bytes("CRITICAL"))) {
            // Reset counter if window expired
            if (block.timestamp - lastResetTimestamp[_serviceId] > RESET_WINDOW) {
                recentCriticalCount[_serviceId] = 0;
                lastResetTimestamp[_serviceId] = block.timestamp;
            }

            recentCriticalCount[_serviceId]++;

            if (recentCriticalCount[_serviceId] >= PENALTY_THRESHOLD) {
                emit PenaltyTriggered(
                    _serviceId,
                    recentCriticalCount[_serviceId],
                    "THROTTLE_AND_REROUTE",
                    block.timestamp
                );
                // Reset after penalty
                recentCriticalCount[_serviceId] = 0;
            }
        }

        return violationId;
    }

    function getViolation(uint256 _id) external view returns (
        string memory serviceId,
        string memory severity,
        uint256 latencyMs,
        uint256 errorRateBps,
        uint256 timestamp,
        uint256 blockNumber
    ) {
        Violation storage v = violations[_id];
        return (v.serviceId, v.severity, v.latencyMs, v.errorRateBps, v.timestamp, v.blockNumber);
    }

    function getViolationCount() external view returns (uint256) {
        return violations.length;
    }

    function getServiceViolationCount(string memory _serviceId) external view returns (uint256) {
        return violationCounts[_serviceId];
    }
}
