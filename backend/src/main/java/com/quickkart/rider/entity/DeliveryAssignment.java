package com.quickkart.rider.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "delivery_assignments")
public class DeliveryAssignment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_id", nullable = false)
    private Long orderId;

    @Column(name = "partner_id", nullable = false)
    private Long partnerId;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(name = "offered_at", nullable = false)
    private OffsetDateTime offeredAt = OffsetDateTime.now();

    @Column(name = "offer_expires_at", nullable = false)
    private OffsetDateTime offerExpiresAt;

    @Column(name = "accepted_at")
    private OffsetDateTime acceptedAt;

    @Column(name = "completed_at")
    private OffsetDateTime completedAt;

    @Column(name = "payout_paise", nullable = false)
    private Long payoutPaise = 5000L;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    public Long getId() { return id; }
    public Long getOrderId() { return orderId; }
    public void setOrderId(Long orderId) { this.orderId = orderId; }
    public Long getPartnerId() { return partnerId; }
    public void setPartnerId(Long partnerId) { this.partnerId = partnerId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; this.updatedAt = OffsetDateTime.now(); }
    public OffsetDateTime getOfferedAt() { return offeredAt; }
    public OffsetDateTime getOfferExpiresAt() { return offerExpiresAt; }
    public void setOfferExpiresAt(OffsetDateTime offerExpiresAt) { this.offerExpiresAt = offerExpiresAt; }
    public OffsetDateTime getAcceptedAt() { return acceptedAt; }
    public void setAcceptedAt(OffsetDateTime acceptedAt) { this.acceptedAt = acceptedAt; }
    public OffsetDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(OffsetDateTime completedAt) { this.completedAt = completedAt; }
    public Long getPayoutPaise() { return payoutPaise; }
    public void setPayoutPaise(Long payoutPaise) { this.payoutPaise = payoutPaise; }
}
