package com.quickkart.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.List;

@Service
public class JwtService {

    private final byte[] secretBytes;
    private final long expirationSeconds;

    public JwtService(
        @Value("${security.jwt.secret}") String secret,
        @Value("${security.jwt.expiration-seconds:86400}") long expirationSeconds
    ) {
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.expirationSeconds = expirationSeconds;
    }

    public String generateToken(Long userId, String phoneNumber, String fullName, Long storeId, List<String> roles) {
        long now = Instant.now().getEpochSecond();
        long exp = now + expirationSeconds;
        String headerJson = "{\"alg\":\"HS256\",\"typ\":\"JWT\"}";
        String rolesJson = roles.stream().map(r -> "\"" + r + "\"").reduce((a, b) -> a + "," + b).orElse("");
        String payloadJson = String.format(
            "{\"sub\":\"%d\",\"phone\":\"%s\",\"name\":\"%s\",\"storeId\":%s,\"roles\":[%s],\"iat\":%d,\"exp\":%d}",
            userId,
            escape(phoneNumber),
            escape(fullName),
            storeId == null ? "null" : storeId.toString(),
            rolesJson,
            now,
            exp
        );

        String header = base64Url(headerJson.getBytes(StandardCharsets.UTF_8));
        String payload = base64Url(payloadJson.getBytes(StandardCharsets.UTF_8));
        String signingInput = header + "." + payload;
        String signature = sign(signingInput);
        return signingInput + "." + signature;
    }

    public StoreManagerPrincipal parseAndValidate(String token) {
        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            throw new IllegalArgumentException("Invalid JWT format");
        }
        String expectedSig = sign(parts[0] + "." + parts[1]);
        if (!MessageDigest.isEqual(expectedSig.getBytes(StandardCharsets.UTF_8), parts[2].getBytes(StandardCharsets.UTF_8))) {
            throw new IllegalArgumentException("Invalid JWT signature");
        }
        String payloadJson = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
        long exp = Long.parseLong(extractJsonValue(payloadJson, "exp"));
        if (Instant.now().getEpochSecond() > exp) {
            throw new IllegalArgumentException("JWT expired");
        }
        Long userId = Long.parseLong(extractJsonValue(payloadJson, "sub"));
        String phone = extractJsonValue(payloadJson, "phone");
        String name = extractJsonValue(payloadJson, "name");
        String storeIdRaw = extractJsonValue(payloadJson, "storeId");
        Long storeId = "null".equals(storeIdRaw) ? null : Long.parseLong(storeIdRaw);
        List<String> roles = extractRoles(payloadJson);
        return new StoreManagerPrincipal(userId, phone, name, storeId, roles);
    }

    private String sign(String input) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secretBytes, "HmacSHA256"));
            return base64Url(mac.doFinal(input.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("JWT signing failed", e);
        }
    }

    private static String base64Url(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String escape(String s) {
        return s == null ? "" : s.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private static String extractJsonValue(String json, String key) {
        String pattern = "\"" + key + "\":";
        int idx = json.indexOf(pattern);
        if (idx < 0) return "null";
        int start = idx + pattern.length();
        if (json.charAt(start) == '"') {
            int end = json.indexOf('"', start + 1);
            return json.substring(start + 1, end);
        }
        int end = start;
        while (end < json.length() && json.charAt(end) != ',' && json.charAt(end) != '}') {
            end++;
        }
        return json.substring(start, end);
    }

    private static List<String> extractRoles(String json) {
        int idx = json.indexOf("\"roles\":[");
        if (idx < 0) return List.of();
        int start = idx + 9;
        int end = json.indexOf(']', start);
        String inside = json.substring(start, end).trim();
        if (inside.isEmpty()) return List.of();
        return java.util.Arrays.stream(inside.split(","))
            .map(s -> s.trim().replace("\"", ""))
            .toList();
    }
}
