package com.quickkart.order.service;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ReservationExpiryJob {

    private final StoreFulfilmentService storeFulfilmentService;

    public ReservationExpiryJob(StoreFulfilmentService storeFulfilmentService) {
        this.storeFulfilmentService = storeFulfilmentService;
    }

    @Scheduled(fixedDelay = 60000)
    public void reapExpiredReservations() {
        storeFulfilmentService.expireStaleReservations();
    }
}
