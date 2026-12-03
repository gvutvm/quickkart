package com.quickkart.order.service;

import com.quickkart.catalogue.entity.Product;
import com.quickkart.catalogue.entity.Store;
import com.quickkart.catalogue.entity.StoreInventory;
import com.quickkart.catalogue.repository.StoreInventoryRepository;
import com.quickkart.catalogue.repository.StoreRepository;
import com.quickkart.common.ApiException;
import com.quickkart.order.dto.*;
import com.quickkart.order.entity.*;
import com.quickkart.order.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class OrderService {

    private static final String DEMO_CUSTOMER_PHONE = "+919876543210";
    private static final long FREE_DELIVERY_THRESHOLD_PAISE = 19900L;
    private static final long DELIVERY_FEE_PAISE = 2500L;
    private static final long PLATFORM_FEE_PAISE = 500L;
    private static final Set<String> ALLOWED_PAYMENT_METHODS = Set.of(
        "SIMULATED_UPI", "SIMULATED_CARD", "CASH_ON_DELIVERY"
    );

    private final StoreRepository storeRepository;
    private final StoreInventoryRepository storeInventoryRepository;
    private final UserRepository userRepository;
    private final AddressRepository addressRepository;
    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    public OrderService(
        StoreRepository storeRepository,
        StoreInventoryRepository storeInventoryRepository,
        UserRepository userRepository,
        AddressRepository addressRepository,
        OrderRepository orderRepository,
        PaymentRepository paymentRepository,
        org.springframework.jdbc.core.JdbcTemplate jdbcTemplate
    ) {
        this.storeRepository = storeRepository;
        this.storeInventoryRepository = storeInventoryRepository;
        this.userRepository = userRepository;
        this.addressRepository = addressRepository;
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional(readOnly = true)
    public List<AddressDto> listCustomerAddresses() {
        return listCustomerAddresses(null);
    }

    @Transactional(readOnly = true)
    public List<AddressDto> listCustomerAddresses(Long customerId) {
        User customer = resolveCustomer(customerId);
        return addressRepository.findByCustomerIdOrderByIsDefaultDescIdAsc(customer.getId())
            .stream()
            .map(a -> new AddressDto(
                a.getId(), a.getLabel(), a.getRecipientName(), a.getRecipientPhone(),
                a.getFlatHouseNo(), a.getBuildingStreet(), a.getLandmark(),
                a.getCity(), a.getState(), a.getPincode(), Boolean.TRUE.equals(a.getIsDefault())
            ))
            .toList();
    }

    @Transactional
    public AddressDto createCustomerAddress(
        Long customerId,
        com.quickkart.order.controller.AddressController.CreateAddressRequest req
    ) {
        User customer = resolveCustomer(customerId);
        Address addr = new Address();
        try {
            var setField = (java.util.function.BiConsumer<String, Object>) (name, val) -> {
                try {
                    var f = Address.class.getDeclaredField(name);
                    f.setAccessible(true);
                    f.set(addr, val);
                } catch (Exception e) { throw new IllegalStateException(e); }
            };
            setField.accept("customerId", customer.getId());
            setField.accept("label", req.label() != null && !req.label().isBlank() ? req.label() : "Home");
            setField.accept("recipientName", req.recipientName());
            setField.accept("recipientPhone", req.recipientPhone());
            setField.accept("flatHouseNo", req.flatHouseNo());
            setField.accept("buildingStreet", req.buildingStreet());
            setField.accept("landmark", req.landmark());
            setField.accept("city", req.city() != null ? req.city() : "Bengaluru");
            setField.accept("state", req.state() != null ? req.state() : "Karnataka");
            setField.accept("pincode", req.pincode());
            setField.accept("latitude", new BigDecimal("12.9345000"));
            setField.accept("longitude", new BigDecimal("77.6265000"));
            setField.accept("isDefault", false);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
        Address saved = addressRepository.save(addr);
        return new AddressDto(saved.getId(), saved.getLabel(), saved.getRecipientName(), saved.getRecipientPhone(),
            saved.getFlatHouseNo(), saved.getBuildingStreet(), saved.getLandmark(),
            saved.getCity(), saved.getState(), saved.getPincode(), Boolean.TRUE.equals(saved.getIsDefault()));
    }

    @Transactional
    public AddressDto updateCustomerAddress(
        Long customerId,
        Long addressId,
        com.quickkart.order.controller.AddressController.CreateAddressRequest req
    ) {
        User customer = resolveCustomer(customerId);
        Address addr = addressRepository.findByIdAndCustomerId(addressId, customer.getId())
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ADDRESS_NOT_FOUND", "Address not found"));
        try {
            var setField = (java.util.function.BiConsumer<String, Object>) (name, val) -> {
                try {
                    var f = Address.class.getDeclaredField(name);
                    f.setAccessible(true);
                    f.set(addr, val);
                } catch (Exception e) { throw new IllegalStateException(e); }
            };
            setField.accept("recipientName", req.recipientName());
            setField.accept("recipientPhone", req.recipientPhone());
            setField.accept("flatHouseNo", req.flatHouseNo());
            setField.accept("buildingStreet", req.buildingStreet());
            setField.accept("pincode", req.pincode());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
        Address saved = addressRepository.save(addr);
        return new AddressDto(saved.getId(), saved.getLabel(), saved.getRecipientName(), saved.getRecipientPhone(),
            saved.getFlatHouseNo(), saved.getBuildingStreet(), saved.getLandmark(),
            saved.getCity(), saved.getState(), saved.getPincode(), Boolean.TRUE.equals(saved.getIsDefault()));
    }

    @Transactional
    public void deleteCustomerAddress(Long customerId, Long addressId) {
        User customer = resolveCustomer(customerId);
        Address addr = addressRepository.findByIdAndCustomerId(addressId, customer.getId())
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ADDRESS_NOT_FOUND", "Address not found"));
        addressRepository.delete(addr);
    }

    @Transactional
    public OrderResponse cancelCustomerOrder(Long orderId) {
        Order order = orderRepository.findForUpdateById(orderId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "Order not found: " + orderId));
        if (!"PLACED".equals(order.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "CANNOT_CANCEL",
                "Only PLACED orders can be cancelled by customer (current: " + order.getStatus() + ")");
        }
        order.setStatus("CANCELLED");
        order.setCancelledAt(OffsetDateTime.now());
        order.setCancellationReason("Cancelled by customer");
        List<Long> productIds = order.getItems().stream().map(OrderItem::getProductId).distinct().sorted().toList();
        if (!productIds.isEmpty()) {
            List<StoreInventory> invs = storeInventoryRepository
                .findAllForUpdateByStoreAndProductIdsOrderByProductIdAsc(order.getStoreId(), productIds);
            Map<Long, StoreInventory> byProd = new HashMap<>();
            for (StoreInventory si : invs) byProd.put(si.getProduct().getId(), si);
            for (OrderItem item : order.getItems()) {
                StoreInventory si = byProd.get(item.getProductId());
                if (si != null) {
                    si.reserve(-Math.min(si.getReservedQuantity(), item.getQuantity()));
                }
            }
        }
        paymentRepository.findByOrderId(order.getId()).ifPresent(p -> {
            p.setStatus("SUCCESS".equals(p.getStatus()) ? "REFUNDED" : "FAILED");
            paymentRepository.save(p);
        });
        return toOrderResponse(orderRepository.save(order));
    }

    @Transactional(readOnly = true)
    public CheckoutQuoteResponse calculateQuote(CheckoutQuoteRequest request) {
        validateStore(request.storeId());
        Map<Long, Integer> mergedQuantities = mergeAndValidateQuantities(request.items());
        List<Long> sortedProductIds = new ArrayList<>(mergedQuantities.keySet());
        Collections.sort(sortedProductIds);

        List<StoreInventory> inventories = storeInventoryRepository
            .findAllByStoreAndProductIdsOrderByProductIdAsc(request.storeId(), sortedProductIds);
        Map<Long, StoreInventory> inventoryByProduct = indexAndValidateCatalogue(sortedProductIds, inventories, request.storeId());

        long itemSubtotal = 0L;
        long itemDiscount = 0L;
        long totalTax = 0L;
        List<CheckoutQuoteResponse.QuoteItemDto> quoteItems = new ArrayList<>();

        for (Long productId : sortedProductIds) {
            int qty = mergedQuantities.get(productId);
            StoreInventory si = inventoryByProduct.get(productId);
            Product p = si.getProduct();
            long lineSelling = p.getSellingPricePaise() * qty;
            long lineMrp = p.getMrpPaise() * qty;
            itemSubtotal += lineSelling;
            itemDiscount += Math.max(0L, lineMrp - lineSelling);
            totalTax += computeUnitTaxPaise(p) * qty;

            int available = si.getAvailableQuantity();
            quoteItems.add(new CheckoutQuoteResponse.QuoteItemDto(
                p.getId(), p.getSku(), p.getName(), p.getUnit(),
                p.getMrpPaise(), p.getSellingPricePaise(), qty, lineSelling,
                available, available >= qty
            ));
        }

        long deliveryFee = itemSubtotal >= FREE_DELIVERY_THRESHOLD_PAISE ? 0L : DELIVERY_FEE_PAISE;
        long couponDiscount = computeCouponDiscount(request.couponCode(), itemSubtotal);
        long total = Math.max(0L, itemSubtotal - couponDiscount + deliveryFee + PLATFORM_FEE_PAISE);

        return new CheckoutQuoteResponse(
            request.storeId(), quoteItems, itemSubtotal, itemDiscount,
            couponDiscount, deliveryFee, PLATFORM_FEE_PAISE, totalTax, total
        );
    }

    @Transactional
    public OrderResponse placeOrder(PlaceOrderRequest request, String idempotencyKey) {
        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            Optional<Order> existing = orderRepository.findByIdempotencyKey(idempotencyKey.trim());
            if (existing.isPresent()) {
                return toOrderResponse(existing.get());
            }
        }

        if (!ALLOWED_PAYMENT_METHODS.contains(request.paymentMethod())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PAYMENT_METHOD",
                "Unsupported payment method: " + request.paymentMethod());
        }

        Store store = validateStore(request.storeId());
        User customer = resolveCustomer(request.customerId());
        ResolvedAddress address = resolveDeliveryAddress(customer.getId(), request, store);

        Map<Long, Integer> mergedQuantities = mergeAndValidateQuantities(request.items());
        List<Long> sortedProductIds = new ArrayList<>(mergedQuantities.keySet());
        Collections.sort(sortedProductIds);

        // Acquire PESSIMISTIC_WRITE locks in strict ascending product_id order
        List<StoreInventory> inventories = storeInventoryRepository
            .findAllForUpdateByStoreAndProductIdsOrderByProductIdAsc(store.getId(), sortedProductIds);
        Map<Long, StoreInventory> inventoryByProduct = indexAndValidateCatalogue(sortedProductIds, inventories, store.getId());

        long itemSubtotal = 0L;
        long itemDiscount = 0L;
        long totalTax = 0L;

        Order order = new Order();
        order.setOrderNumber("QK-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 4).toUpperCase());
        order.setDeliveryOtp(String.format("%04d", java.util.concurrent.ThreadLocalRandom.current().nextInt(1000, 10000)));
        order.setIdempotencyKey(idempotencyKey != null && !idempotencyKey.isBlank() ? idempotencyKey.trim() : null);
        order.setCustomerId(customer.getId());
        order.setStoreId(store.getId());
        order.setStatus("PLACED");
        order.setDeliveryRecipientName(address.recipientName());
        order.setDeliveryRecipientPhone(address.recipientPhone());
        order.setDeliveryAddressLine(address.addressLine());
        order.setDeliveryLandmark(address.landmark());
        order.setDeliveryPincode(address.pincode());
        order.setDeliveryLatitude(address.latitude());
        order.setDeliveryLongitude(address.longitude());
        order.setPlacedAt(OffsetDateTime.now());

        for (Long productId : sortedProductIds) {
            int qty = mergedQuantities.get(productId);
            StoreInventory si = inventoryByProduct.get(productId);
            int available = si.getAvailableQuantity();
            if (available < qty) {
                throw new ApiException(HttpStatus.CONFLICT, "INSUFFICIENT_STOCK",
                    "Insufficient stock for " + si.getProduct().getName()
                        + " (requested " + qty + ", available " + available + ")");
            }

            si.reserve(qty);
            Product p = si.getProduct();
            long unitTax = computeUnitTaxPaise(p);
            long lineSelling = p.getSellingPricePaise() * qty;
            long lineMrp = p.getMrpPaise() * qty;

            itemSubtotal += lineSelling;
            itemDiscount += Math.max(0L, lineMrp - lineSelling);
            totalTax += unitTax * qty;

            OrderItem item = new OrderItem();
            item.setProductId(p.getId());
            item.setSkuSnapshot(p.getSku());
            item.setProductNameSnapshot(p.getName());
            item.setUnitSnapshot(p.getUnit());
            item.setUnitMrpPaise(p.getMrpPaise());
            item.setUnitSellingPricePaise(p.getSellingPricePaise());
            item.setUnitTaxPaise(unitTax);
            item.setQuantity(qty);
            order.addItem(item);
        }

        long deliveryFee = itemSubtotal >= FREE_DELIVERY_THRESHOLD_PAISE ? 0L : DELIVERY_FEE_PAISE;
        long couponDiscount = computeCouponDiscount(request.couponCode(), itemSubtotal);
        long total = Math.max(0L, itemSubtotal - couponDiscount + deliveryFee + PLATFORM_FEE_PAISE);

        order.setItemSubtotalPaise(itemSubtotal);
        order.setItemDiscountPaise(itemDiscount);
        order.setCouponDiscountPaise(couponDiscount);
        order.setDeliveryFeePaise(deliveryFee);
        order.setPlatformFeePaise(PLATFORM_FEE_PAISE);
        order.setTaxPaise(totalTax);
        order.setTotalAmountPaise(total);

        Order savedOrder = orderRepository.save(order);

        Payment payment = new Payment();
        payment.setOrderId(savedOrder.getId());
        payment.setPaymentMethod(request.paymentMethod());
        boolean isCod = "CASH_ON_DELIVERY".equals(request.paymentMethod());
        payment.setStatus(isCod ? "PENDING" : "SUCCESS");
        payment.setAmountPaise(total);
        payment.setTransactionReference("TXN-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase());
        payment.setIdempotencyKey(savedOrder.getIdempotencyKey());
        if (!isCod) {
            payment.setPaidAt(OffsetDateTime.now());
        }
        paymentRepository.save(payment);

        return toOrderResponse(savedOrder, store.getName(), payment);
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrder(Long orderId) {
        Order order = orderRepository.findWithItemsById(orderId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "Order not found: " + orderId));
        return toOrderResponse(order);
    }

    private Store validateStore(Long storeId) {
        Store store = storeRepository.findById(storeId)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "STORE_NOT_FOUND", "Store not found: " + storeId));
        if (!"ACTIVE".equals(store.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "STORE_INACTIVE", "Store is not active: " + storeId);
        }
        return store;
    }

    private User resolveCustomer(Long customerId) {
        if (customerId != null) {
            return userRepository.findById(customerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CUSTOMER_NOT_FOUND", "Customer not found: " + customerId));
        }
        return userRepository.findByPhoneNumber(DEMO_CUSTOMER_PHONE)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CUSTOMER_NOT_FOUND", "Demo customer not found"));
    }

    private record ResolvedAddress(
        String recipientName, String recipientPhone, String addressLine,
        String landmark, String pincode, BigDecimal latitude, BigDecimal longitude
    ) {}

    private ResolvedAddress resolveDeliveryAddress(Long customerId, PlaceOrderRequest request, Store store) {
        if (request.addressId() != null) {
            Address addr = addressRepository.findByIdAndCustomerId(request.addressId(), customerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ADDRESS_NOT_FOUND", "Address not found: " + request.addressId()));
            String fullLine = addr.getFlatHouseNo() + ", " + addr.getBuildingStreet() + ", " + addr.getCity();
            return new ResolvedAddress(
                addr.getRecipientName(), addr.getRecipientPhone(), fullLine,
                addr.getLandmark(), addr.getPincode(), addr.getLatitude(), addr.getLongitude()
            );
        }
        if (request.deliveryAddress() != null) {
            DeliveryAddressInput input = request.deliveryAddress();
            return new ResolvedAddress(
                input.recipientName().trim(), input.recipientPhone().trim(), input.addressLine().trim(),
                input.landmark(), input.pincode().trim(), store.getLatitude(), store.getLongitude()
            );
        }
        throw new ApiException(HttpStatus.BAD_REQUEST, "ADDRESS_REQUIRED", "Either addressId or deliveryAddress is required");
    }

    private Map<Long, Integer> mergeAndValidateQuantities(List<CartItemInput> items) {
        Map<Long, Integer> merged = new HashMap<>();
        for (CartItemInput item : items) {
            if (item.quantity() == null || item.quantity() <= 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_QUANTITY", "Quantity must be greater than 0");
            }
            merged.merge(item.productId(), item.quantity(), Integer::sum);
        }
        return merged;
    }

    private Map<Long, StoreInventory> indexAndValidateCatalogue(
        List<Long> sortedProductIds, List<StoreInventory> inventories, Long storeId
    ) {
        Map<Long, StoreInventory> map = new HashMap<>();
        for (StoreInventory si : inventories) {
            if (Boolean.TRUE.equals(si.getProduct().getIsActive())) {
                map.put(si.getProduct().getId(), si);
            }
        }
        for (Long productId : sortedProductIds) {
            if (!map.containsKey(productId)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "PRODUCT_NOT_IN_STORE",
                    "Product " + productId + " is not available in store " + storeId);
            }
        }
        return map;
    }

    private long computeCouponDiscount(String couponCode, long itemSubtotal) {
        if (couponCode == null || couponCode.isBlank()) return 0L;
        var rows = jdbcTemplate.queryForList(
            """
            SELECT discount_type, discount_value, min_order_value_paise, max_discount_paise
            FROM coupons
            WHERE UPPER(code) = UPPER(?) AND is_active = TRUE
              AND valid_from <= CURRENT_TIMESTAMP AND valid_until >= CURRENT_TIMESTAMP
            """,
            couponCode.trim()
        );
        if (rows.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_COUPON", "Invalid or expired coupon: " + couponCode);
        }
        var c = rows.get(0);
        long minOrder = ((Number) c.get("min_order_value_paise")).longValue();
        if (itemSubtotal < minOrder) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "COUPON_MIN_ORDER",
                "Minimum order value for coupon is ₹" + (minOrder / 100));
        }
        String type = (String) c.get("discount_type");
        long value = ((Number) c.get("discount_value")).longValue();
        Long maxDisc = c.get("max_discount_paise") != null ? ((Number) c.get("max_discount_paise")).longValue() : null;
        long discount = "PERCENTAGE".equals(type) ? (itemSubtotal * value) / 100L : value;
        if (maxDisc != null) discount = Math.min(discount, maxDisc);
        return Math.min(discount, itemSubtotal);
    }

    private long computeUnitTaxPaise(Product p) {
        if (p.getTaxRatePercent() == null || p.getTaxRatePercent().compareTo(BigDecimal.ZERO) <= 0) {
            return 0L;
        }
        return BigDecimal.valueOf(p.getSellingPricePaise())
            .multiply(p.getTaxRatePercent())
            .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP)
            .longValue();
    }

    private OrderResponse toOrderResponse(Order order) {
        String storeName = storeRepository.findById(order.getStoreId()).map(Store::getName).orElse("QuickKart Store");
        Payment payment = paymentRepository.findByOrderId(order.getId()).orElse(null);
        return toOrderResponse(order, storeName, payment);
    }

    private OrderResponse toOrderResponse(Order order, String storeName, Payment payment) {
        List<OrderResponse.OrderItemDto> itemDtos = order.getItems().stream()
            .map(i -> new OrderResponse.OrderItemDto(
                i.getProductId(), i.getSkuSnapshot(), i.getProductNameSnapshot(), i.getUnitSnapshot(),
                i.getUnitMrpPaise(), i.getUnitSellingPricePaise(), i.getQuantity(),
                i.getUnitSellingPricePaise() * i.getQuantity()
            ))
            .toList();

        return new OrderResponse(
            order.getId(),
            order.getOrderNumber(),
            order.getStatus(),
            order.getStoreId(),
            storeName,
            order.getDeliveryRecipientName(),
            order.getDeliveryRecipientPhone(),
            order.getDeliveryAddressLine(),
            order.getDeliveryPincode(),
            order.getItemSubtotalPaise(),
            order.getItemDiscountPaise(),
            order.getDeliveryFeePaise(),
            order.getPlatformFeePaise(),
            order.getTaxPaise(),
            order.getTotalAmountPaise(),
            payment != null ? payment.getPaymentMethod() : "SIMULATED_UPI",
            payment != null ? payment.getStatus() : "PENDING",
            order.getPlacedAt(),
            order.getPlacedAt().plusMinutes(15),
            order.getDeliveryOtp(),
            itemDtos
        );
    }
}
