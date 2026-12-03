package com.quickkart.order.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "orders")
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_number", nullable = false, unique = true, length = 64)
    private String orderNumber;

    @Column(name = "idempotency_key", unique = true, length = 128)
    private String idempotencyKey;

    @Column(name = "customer_id", nullable = false)
    private Long customerId;

    @Column(name = "store_id", nullable = false)
    private Long storeId;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(name = "delivery_recipient_name", nullable = false, length = 150)
    private String deliveryRecipientName;

    @Column(name = "delivery_recipient_phone", nullable = false, length = 20)
    private String deliveryRecipientPhone;

    @Column(name = "delivery_address_line", nullable = false, length = 500)
    private String deliveryAddressLine;

    @Column(name = "delivery_landmark", length = 255)
    private String deliveryLandmark;

    @Column(name = "delivery_pincode", nullable = false, length = 20)
    private String deliveryPincode;

    @Column(name = "delivery_latitude", nullable = false, precision = 10, scale = 7)
    private BigDecimal deliveryLatitude;

    @Column(name = "delivery_longitude", nullable = false, precision = 10, scale = 7)
    private BigDecimal deliveryLongitude;

    @Column(name = "item_subtotal_paise", nullable = false)
    private Long itemSubtotalPaise;

    @Column(name = "item_discount_paise", nullable = false)
    private Long itemDiscountPaise;

    @Column(name = "coupon_discount_paise", nullable = false)
    private Long couponDiscountPaise = 0L;

    @Column(name = "delivery_fee_paise", nullable = false)
    private Long deliveryFeePaise;

    @Column(name = "platform_fee_paise", nullable = false)
    private Long platformFeePaise;

    @Column(name = "tax_paise", nullable = false)
    private Long taxPaise;

    @Column(name = "total_amount_paise", nullable = false)
    private Long totalAmountPaise;

    @Column(name = "pickup_token", length = 20)
    private String pickupToken;

    @Column(name = "delivery_otp", length = 6)
    private String deliveryOtp;

    @Column(name = "placed_at", nullable = false)
    private OffsetDateTime placedAt;

    @Column(name = "accepted_at")
    private OffsetDateTime acceptedAt;

    @Column(name = "packed_at")
    private OffsetDateTime packedAt;

    @Column(name = "picked_up_at")
    private OffsetDateTime pickedUpAt;

    @Column(name = "cancelled_at")
    private OffsetDateTime cancelledAt;

    @Column(name = "cancellation_reason", length = 255)
    private String cancellationReason;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OrderItem> items = new ArrayList<>();

    public Long getId() { return id; }
    public String getOrderNumber() { return orderNumber; }
    public void setOrderNumber(String orderNumber) { this.orderNumber = orderNumber; }
    public String getIdempotencyKey() { return idempotencyKey; }
    public void setIdempotencyKey(String idempotencyKey) { this.idempotencyKey = idempotencyKey; }
    public Long getCustomerId() { return customerId; }
    public void setCustomerId(Long customerId) { this.customerId = customerId; }
    public Long getStoreId() { return storeId; }
    public void setStoreId(Long storeId) { this.storeId = storeId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getDeliveryRecipientName() { return deliveryRecipientName; }
    public void setDeliveryRecipientName(String deliveryRecipientName) { this.deliveryRecipientName = deliveryRecipientName; }
    public String getDeliveryRecipientPhone() { return deliveryRecipientPhone; }
    public void setDeliveryRecipientPhone(String deliveryRecipientPhone) { this.deliveryRecipientPhone = deliveryRecipientPhone; }
    public String getDeliveryAddressLine() { return deliveryAddressLine; }
    public void setDeliveryAddressLine(String deliveryAddressLine) { this.deliveryAddressLine = deliveryAddressLine; }
    public String getDeliveryLandmark() { return deliveryLandmark; }
    public void setDeliveryLandmark(String deliveryLandmark) { this.deliveryLandmark = deliveryLandmark; }
    public String getDeliveryPincode() { return deliveryPincode; }
    public void setDeliveryPincode(String deliveryPincode) { this.deliveryPincode = deliveryPincode; }
    public BigDecimal getDeliveryLatitude() { return deliveryLatitude; }
    public void setDeliveryLatitude(BigDecimal deliveryLatitude) { this.deliveryLatitude = deliveryLatitude; }
    public BigDecimal getDeliveryLongitude() { return deliveryLongitude; }
    public void setDeliveryLongitude(BigDecimal deliveryLongitude) { this.deliveryLongitude = deliveryLongitude; }
    public Long getItemSubtotalPaise() { return itemSubtotalPaise; }
    public void setItemSubtotalPaise(Long itemSubtotalPaise) { this.itemSubtotalPaise = itemSubtotalPaise; }
    public Long getItemDiscountPaise() { return itemDiscountPaise; }
    public void setItemDiscountPaise(Long itemDiscountPaise) { this.itemDiscountPaise = itemDiscountPaise; }
    public Long getCouponDiscountPaise() { return couponDiscountPaise; }
    public void setCouponDiscountPaise(Long couponDiscountPaise) { this.couponDiscountPaise = couponDiscountPaise; }
    public Long getDeliveryFeePaise() { return deliveryFeePaise; }
    public void setDeliveryFeePaise(Long deliveryFeePaise) { this.deliveryFeePaise = deliveryFeePaise; }
    public Long getPlatformFeePaise() { return platformFeePaise; }
    public void setPlatformFeePaise(Long platformFeePaise) { this.platformFeePaise = platformFeePaise; }
    public Long getTaxPaise() { return taxPaise; }
    public void setTaxPaise(Long taxPaise) { this.taxPaise = taxPaise; }
    public Long getTotalAmountPaise() { return totalAmountPaise; }
    public void setTotalAmountPaise(Long totalAmountPaise) { this.totalAmountPaise = totalAmountPaise; }
    public String getPickupToken() { return pickupToken; }
    public void setPickupToken(String pickupToken) { this.pickupToken = pickupToken; }
    public String getDeliveryOtp() { return deliveryOtp; }
    public void setDeliveryOtp(String deliveryOtp) { this.deliveryOtp = deliveryOtp; }
    public OffsetDateTime getPlacedAt() { return placedAt; }
    public void setPlacedAt(OffsetDateTime placedAt) { this.placedAt = placedAt; }
    public OffsetDateTime getAcceptedAt() { return acceptedAt; }
    public void setAcceptedAt(OffsetDateTime acceptedAt) { this.acceptedAt = acceptedAt; }
    public OffsetDateTime getPackedAt() { return packedAt; }
    public void setPackedAt(OffsetDateTime packedAt) { this.packedAt = packedAt; }
    public OffsetDateTime getPickedUpAt() { return pickedUpAt; }
    public void setPickedUpAt(OffsetDateTime pickedUpAt) { this.pickedUpAt = pickedUpAt; }
    public OffsetDateTime getCancelledAt() { return cancelledAt; }
    public void setCancelledAt(OffsetDateTime cancelledAt) { this.cancelledAt = cancelledAt; }
    public String getCancellationReason() { return cancellationReason; }
    public void setCancellationReason(String cancellationReason) { this.cancellationReason = cancellationReason; }
    public List<OrderItem> getItems() { return items; }
    public void addItem(OrderItem item) {
        item.setOrder(this);
        this.items.add(item);
    }
}
