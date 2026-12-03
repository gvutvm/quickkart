package com.quickkart.order.controller;

import com.quickkart.common.ApiResponse;
import com.quickkart.order.dto.CheckoutQuoteRequest;
import com.quickkart.order.dto.CheckoutQuoteResponse;
import com.quickkart.order.dto.OrderResponse;
import com.quickkart.order.dto.PlaceOrderRequest;
import com.quickkart.order.service.OrderService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class CheckoutController {

    private final OrderService orderService;

    public CheckoutController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping("/checkout/quote")
    public ApiResponse<CheckoutQuoteResponse> calculateQuote(@Valid @RequestBody CheckoutQuoteRequest request) {
        return ApiResponse.ok(orderService.calculateQuote(request), "Checkout quote calculated");
    }

    @PostMapping("/orders")
    public ResponseEntity<ApiResponse<OrderResponse>> placeOrder(
        org.springframework.security.core.Authentication auth,
        @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey,
        @Valid @RequestBody PlaceOrderRequest request
    ) {
        Long authCustomerId = auth != null && auth.getPrincipal() instanceof com.quickkart.auth.StoreManagerPrincipal p
            ? p.userId() : request.customerId();
        PlaceOrderRequest effectiveRequest = new PlaceOrderRequest(
            request.storeId(), authCustomerId, request.addressId(), request.deliveryAddress(),
            request.paymentMethod(), request.couponCode(), request.items()
        );
        OrderResponse order = orderService.placeOrder(effectiveRequest, idempotencyKey);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.ok(order, "Order placed successfully"));
    }

    @GetMapping("/orders/{id}")
    public ApiResponse<OrderResponse> getOrder(@PathVariable Long id) {
        return ApiResponse.ok(orderService.getOrder(id), "Order fetched successfully");
    }

    @PostMapping("/orders/{id}/cancel")
    public ApiResponse<OrderResponse> cancelOrder(@PathVariable Long id) {
        return ApiResponse.ok(orderService.cancelCustomerOrder(id), "Order cancelled successfully");
    }
}
