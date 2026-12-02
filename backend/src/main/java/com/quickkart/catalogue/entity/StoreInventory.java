package com.quickkart.catalogue.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "store_inventory")
public class StoreInventory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @Column(name = "on_hand_quantity", nullable = false)
    private Integer onHandQuantity;

    @Column(name = "reserved_quantity", nullable = false)
    private Integer reservedQuantity;

    @Column(name = "reorder_threshold", nullable = false)
    private Integer reorderThreshold;

    @Version
    @Column(nullable = false)
    private Long version;

    public Long getId() { return id; }
    public Store getStore() { return store; }
    public Product getProduct() { return product; }
    public Integer getOnHandQuantity() { return onHandQuantity; }
    public Integer getReservedQuantity() { return reservedQuantity; }
    public Integer getReorderThreshold() { return reorderThreshold; }
    public Long getVersion() { return version; }

    public int getAvailableQuantity() {
        return Math.max(0, onHandQuantity - reservedQuantity);
    }

    public void reserve(int quantity) {
        this.reservedQuantity += quantity;
    }
}
