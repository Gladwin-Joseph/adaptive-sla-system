// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title SLARegistry
 * @dev Stores SLA definitions between microservices.
 * Each SLA specifies thresholds for latency, error rate, and availability.
 */
contract SLARegistry {
    address public owner;

    struct SLADefinition {
        string consumerService;
        string providerService;
        uint256 maxLatencyMs;       // p99 latency threshold in ms
        uint256 maxErrorRateBps;    // error rate in basis points (100 = 1%)
        uint256 minAvailabilityBps; // availability in basis points (9950 = 99.5%)
        bool isActive;
    }

    // slaId => SLADefinition
    mapping(bytes32 => SLADefinition) public slas;
    bytes32[] public slaIds;

    event SLACreated(bytes32 indexed slaId, string consumerService, string providerService);
    event SLAUpdated(bytes32 indexed slaId);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner can call this");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function createSLA(
        string memory _consumer,
        string memory _provider,
        uint256 _maxLatencyMs,
        uint256 _maxErrorRateBps,
        uint256 _minAvailabilityBps
    ) external onlyOwner returns (bytes32) {
        bytes32 slaId = keccak256(abi.encodePacked(_consumer, _provider));
        require(!slas[slaId].isActive, "SLA already exists");

        slas[slaId] = SLADefinition({
            consumerService: _consumer,
            providerService: _provider,
            maxLatencyMs: _maxLatencyMs,
            maxErrorRateBps: _maxErrorRateBps,
            minAvailabilityBps: _minAvailabilityBps,
            isActive: true
        });

        slaIds.push(slaId);
        emit SLACreated(slaId, _consumer, _provider);
        return slaId;
    }

    function getSLA(bytes32 _slaId) external view returns (SLADefinition memory) {
        return slas[_slaId];
    }

    function getSLACount() external view returns (uint256) {
        return slaIds.length;
    }

    function getAllSLAIds() external view returns (bytes32[] memory) {
        return slaIds;
    }
}
