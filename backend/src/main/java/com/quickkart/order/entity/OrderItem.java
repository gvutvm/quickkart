package com.quickkart.order.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "order_items")
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private Order order;

    @Column(name = "product_id", nullable = false)
    private Long productId;

    @Column(name = "sku_snapshot", nullable = false, length = 64)
    private String skuSnapshot;

    @Column(name = "product_name_snapshot", nullable = false, length = 255)
    private String productNameSnapshot;

    @Column(name = "unit_snapshot", nullable = false, length = 50)
    private String unitSnapshot;

    @Column(name = "unit_mrp_paise", nullable = false)
    private Long unitMrpPaise;

    @Column(name = "unit_selling_price_paise", nullable = false)
    private Long unitSellingPricePaise;

    @Column(name = "unit_tax_paise", nullable = false)
    private Long unitTaxPaise;

    @Column(nullable = false)
    private Integer quantity;

    @Column(name = "is_picked", nullable = false)
    private Boolean isPicked = false;

    @Column(name = "picked_at")
    private java.time.OffsetDateTime pickedAt;

    public Long getId() { return id; }
    public Order getOrder() { return order; }
    public void setOrder(Order order) { this.order = order; }
    public Long getProductId() { return productId; }
    public void setProductId(Long productId) { this.productId = productId; }
    public String getSkuSnapshot() { return skuSnapshot; }
    public void setSkuSnapshot(String skuSnapshot) { this.skuSnapshot = skuSnapshot; }
    public String getProductNameSnapshot() { return productNameSnapshot; }
    public void setProductNameSnapshot(String productNameSnapshot) { this.productNameSnapshot = productNameSnapshot; }
    public String getUnitSnapshot() { return unitSnapshot; }
    public void setUnitSnapshot(String unitSnapshot) { this.unitSnapshot = unitSnapshot; }
    public Long getUnitMrpPaise() { return unitMrpPaise; }
    public void setUnitMrpPaise(Long unitMrpPaise) { this.unitMrpPaise = unitMrpPaise; }
    public Long getUnitSellingPricePaise() { return unitSellingPricePaise; }
    public void setUnitSellingPricePaise(Long unitSellingPricePaise) { this.unitSellingPricePaise = unitSellingPricePaise; }
    public Long getUnitTaxPaise() { return unitTaxPaise; }
    public void setUnitTaxPaise(Long unitTaxPaise) { this.unitTaxPaise = unitTaxPaise; }
    public Integer getQuantity() { return quantity; }
    public void setQuantity(Integer quantity) { this.quantity = quantity; }
    public Boolean getIsPicked() { return isPicked; }
    public void setIsPicked(Boolean isPicked) { this.isPicked = isPicked; }
    public java.time.OffsetDateTime getPickedAt() { return pickedAt; }
    public void setPickedAt(java.time.OffsetDateTime pickedAt) { this.pickedAt = pickedAt; }
}
