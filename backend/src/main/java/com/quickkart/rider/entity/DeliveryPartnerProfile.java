package com.quickkart.rider.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Entity
@Table(name = "delivery_partner_profiles")
public class DeliveryPartnerProfile {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(name = "vehicle_type", nullable = false, length = 50)
    private String vehicleType;

    @Column(name = "vehicle_number", length = 50)
    private String vehicleNumber;

    @Column(name = "is_online", nullable = false)
    private Boolean isOnline;

    @Column(name = "is_busy", nullable = false)
    private Boolean isBusy;

    @Column(name = "verification_status", nullable = false, length = 30)
    private String verificationStatus;

    @Column(name = "current_latitude", precision = 10, scale = 7)
    private BigDecimal currentLatitude;

    @Column(name = "current_longitude", precision = 10, scale = 7)
    private BigDecimal currentLongitude;

    @Column(name = "last_location_time")
    private OffsetDateTime lastLocationTime;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    public Long getUserId() { return userId; }
    public String getVehicleType() { return vehicleType; }
    public String getVehicleNumber() { return vehicleNumber; }
    public Boolean getIsOnline() { return isOnline; }
    public void setIsOnline(Boolean isOnline) { this.isOnline = isOnline; this.updatedAt = OffsetDateTime.now(); }
    public Boolean getIsBusy() { return isBusy; }
    public void setIsBusy(Boolean isBusy) { this.isBusy = isBusy; this.updatedAt = OffsetDateTime.now(); }
    public String getVerificationStatus() { return verificationStatus; }
    public BigDecimal getCurrentLatitude() { return currentLatitude; }
    public void setCurrentLatitude(BigDecimal currentLatitude) { this.currentLatitude = currentLatitude; }
    public BigDecimal getCurrentLongitude() { return currentLongitude; }
    public void setCurrentLongitude(BigDecimal currentLongitude) { this.currentLongitude = currentLongitude; }
    public OffsetDateTime getLastLocationTime() { return lastLocationTime; }
    public void setLastLocationTime(OffsetDateTime lastLocationTime) { this.lastLocationTime = lastLocationTime; this.updatedAt = OffsetDateTime.now(); }
}
