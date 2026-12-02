package com.quickkart.catalogue.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "products")
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String sku;

    @Column(unique = true, length = 64)
    private String barcode;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Column(name = "image_url", length = 500)
    private String imageUrl;

    @Column(nullable = false, length = 50)
    private String unit;

    @Column(name = "mrp_paise", nullable = false)
    private Long mrpPaise;

    @Column(name = "selling_price_paise", nullable = false)
    private Long sellingPricePaise;

    @Column(name = "tax_rate_percent", nullable = false, precision = 5, scale = 2)
    private BigDecimal taxRatePercent;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive;

    public Long getId() { return id; }
    public String getSku() { return sku; }
    public String getBarcode() { return barcode; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public Category getCategory() { return category; }
    public String getImageUrl() { return imageUrl; }
    public String getUnit() { return unit; }
    public Long getMrpPaise() { return mrpPaise; }
    public Long getSellingPricePaise() { return sellingPricePaise; }
    public BigDecimal getTaxRatePercent() { return taxRatePercent; }
    public Boolean getIsActive() { return isActive; }
}
