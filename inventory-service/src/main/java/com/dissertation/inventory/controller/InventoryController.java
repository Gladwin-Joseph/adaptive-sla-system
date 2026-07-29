package com.dissertation.inventory.controller;

import com.dissertation.inventory.model.InventoryItem;
import com.dissertation.inventory.service.InventoryService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Collection;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {
    private final InventoryService inventoryService;
    public InventoryController(InventoryService inventoryService) { this.inventoryService = inventoryService; }

    @GetMapping("/check/{productId}")
    public ResponseEntity<Boolean> checkAvailability(@PathVariable String productId, @RequestParam int quantity) {
        return ResponseEntity.ok(inventoryService.checkAvailability(productId, quantity));
    }

    @PostMapping("/reserve/{productId}")
    public ResponseEntity<Boolean> reserveStock(@PathVariable String productId, @RequestParam int quantity) {
        return ResponseEntity.ok(inventoryService.reserveStock(productId, quantity));
    }

    @GetMapping
    public ResponseEntity<Collection<InventoryItem>> getAllInventory() {
        return ResponseEntity.ok(inventoryService.getAllInventory().values());
    }

    @GetMapping("/health")
    public ResponseEntity<String> health() { return ResponseEntity.ok("Inventory Service is running"); }
}
