package com.dissertation.shipping.model;
import lombok.AllArgsConstructor; import lombok.Data; import lombok.NoArgsConstructor;
@Data @NoArgsConstructor @AllArgsConstructor
public class ShippingRequest {
    private String orderId; private String productId; private int quantity;
}
