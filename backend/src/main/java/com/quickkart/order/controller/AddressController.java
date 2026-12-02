package com.quickkart.order.controller;

import com.quickkart.common.ApiResponse;
import com.quickkart.order.dto.AddressDto;
import com.quickkart.order.service.OrderService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/customer/addresses")
public class AddressController {

    private final OrderService orderService;

    public AddressController(OrderService orderService) {
        this.orderService = orderService;
    }

    @GetMapping
    public ApiResponse<List<AddressDto>> listAddresses() {
        return ApiResponse.ok(orderService.listCustomerAddresses(), "Addresses fetched successfully");
    }
}
