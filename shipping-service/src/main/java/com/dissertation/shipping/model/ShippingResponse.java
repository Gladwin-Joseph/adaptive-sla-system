package com.dissertation.shipping.model;
import lombok.AllArgsConstructor; import lombok.Data; import lombok.NoArgsConstructor;
@Data @NoArgsConstructor @AllArgsConstructor
public class ShippingResponse {
    private String trackingId; private String orderId; private String status; private String estimatedDelivery;
}
