package com.dissertation.shipping.controller;
import com.dissertation.shipping.model.ShippingRequest;
import com.dissertation.shipping.model.ShippingResponse;
import com.dissertation.shipping.service.ShippingService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController @RequestMapping("/api/shipping")
public class ShippingController {
    private final ShippingService shippingService;
    public ShippingController(ShippingService shippingService) { this.shippingService = shippingService; }

    @PostMapping("/initiate")
    public ResponseEntity<ShippingResponse> initiateShipping(@RequestBody ShippingRequest request) {
        return ResponseEntity.ok(shippingService.initiateShipping(request));
    }
    @GetMapping("/health")
    public ResponseEntity<String> health() { return ResponseEntity.ok("Shipping Service is running"); }
}
