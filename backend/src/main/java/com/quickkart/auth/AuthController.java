package com.quickkart.auth;

import com.quickkart.common.ApiException;
import com.quickkart.common.ApiResponse;
import com.quickkart.order.entity.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    public record LoginRequest(
        @NotBlank(message = "identifier is required") String identifier,
        @NotBlank(message = "password is required") String password
    ) {}

    public record RegisterRequest(
        @NotBlank(message = "fullName is required") String fullName,
        @NotBlank(message = "phoneNumber is required") String phoneNumber,
        String email,
        @NotBlank(message = "password is required") String password
    ) {}

    public record LoginResponse(
        Long userId,
        String fullName,
        String phoneNumber,
        String email,
        Long storeId,
        List<String> roles,
        String accessToken
    ) {}

    private final JdbcTemplate jdbcTemplate;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(JdbcTemplate jdbcTemplate, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.jdbcTemplate = jdbcTemplate;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        List<User> users = jdbcTemplate.query(
            "SELECT id, phone_number, email, full_name, password_hash, status FROM users WHERE phone_number = ? OR LOWER(email) = LOWER(?)",
            (rs, rowNum) -> {
                User u = new User();
                try {
                    var idField = User.class.getDeclaredField("id");
                    idField.setAccessible(true);
                    idField.set(u, rs.getLong("id"));
                    var phoneField = User.class.getDeclaredField("phoneNumber");
                    phoneField.setAccessible(true);
                    phoneField.set(u, rs.getString("phone_number"));
                    var emailField = User.class.getDeclaredField("email");
                    emailField.setAccessible(true);
                    emailField.set(u, rs.getString("email"));
                    var nameField = User.class.getDeclaredField("fullName");
                    nameField.setAccessible(true);
                    nameField.set(u, rs.getString("full_name"));
                    var hashField = User.class.getDeclaredField("passwordHash");
                    hashField.setAccessible(true);
                    hashField.set(u, rs.getString("password_hash"));
                    var statusField = User.class.getDeclaredField("status");
                    statusField.setAccessible(true);
                    statusField.set(u, rs.getString("status"));
                } catch (Exception e) {
                    throw new IllegalStateException(e);
                }
                return u;
            },
            request.identifier().trim(),
            request.identifier().trim()
        );

        if (users.isEmpty()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid credentials");
        }
        User user = users.get(0);
        if (!"ACTIVE".equals(user.getStatus()) || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid credentials");
        }

        List<String> roles = jdbcTemplate.queryForList(
            "SELECT r.name FROM roles r JOIN user_roles ur ON ur.role_id = r.id WHERE ur.user_id = ?",
            String.class,
            user.getId()
        );

        List<Long> storeIds = jdbcTemplate.queryForList(
            "SELECT store_id FROM store_manager_assignments WHERE user_id = ? LIMIT 1",
            Long.class,
            user.getId()
        );
        Long storeId = storeIds.isEmpty() ? null : storeIds.get(0);

        String token = jwtService.generateToken(user.getId(), user.getPhoneNumber(), user.getFullName(), storeId, roles);
        return ApiResponse.ok(
            new LoginResponse(user.getId(), user.getFullName(), user.getPhoneNumber(), user.getEmail(), storeId, roles, token),
            "Login successful"
        );
    }

    @PostMapping("/register")
    public ApiResponse<LoginResponse> register(@Valid @RequestBody RegisterRequest request) {
        String phone = request.phoneNumber().trim();
        String email = request.email() != null && !request.email().isBlank() ? request.email().trim() : null;
        Integer existing = jdbcTemplate.queryForObject(
            "SELECT COUNT(*) FROM users WHERE phone_number = ? OR (? IS NOT NULL AND LOWER(email) = LOWER(?))",
            Integer.class, phone, email, email
        );
        if (existing != null && existing > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "USER_ALREADY_EXISTS", "Phone or email already registered");
        }
        String hash = passwordEncoder.encode(request.password());
        Long userId = jdbcTemplate.queryForObject(
            "INSERT INTO users (phone_number, email, password_hash, full_name, status) VALUES (?, ?, ?, ?, 'ACTIVE') RETURNING id",
            Long.class, phone, email, hash, request.fullName().trim()
        );
        jdbcTemplate.update(
            "INSERT INTO user_roles (user_id, role_id) SELECT ?, id FROM roles WHERE name = 'ROLE_CUSTOMER'",
            userId
        );
        List<String> roles = List.of("ROLE_CUSTOMER");
        String token = jwtService.generateToken(userId, phone, request.fullName().trim(), null, roles);
        return ApiResponse.ok(
            new LoginResponse(userId, request.fullName().trim(), phone, email, null, roles, token),
            "Registration successful"
        );
    }

    public record GoogleLoginRequest(
        @NotBlank(message = "email is required") String email,
        String fullName
    ) {}

    @PostMapping("/google")
    public ApiResponse<LoginResponse> googleLogin(@Valid @RequestBody GoogleLoginRequest request) {
        String email = request.email().trim().toLowerCase();
        String name = request.fullName() != null && !request.fullName().isBlank()
            ? request.fullName().trim() : email.split("@")[0];
        var existing = jdbcTemplate.queryForList(
            "SELECT id, phone_number, full_name FROM users WHERE LOWER(email) = ?", email);
        Long userId;
        String phone;
        if (existing.isEmpty()) {
            phone = "+91" + String.format("%010d", Math.abs(email.hashCode()) % 10000000000L);
            String hash = passwordEncoder.encode(java.util.UUID.randomUUID().toString());
            userId = jdbcTemplate.queryForObject(
                "INSERT INTO users (phone_number, email, password_hash, full_name, status) VALUES (?, ?, ?, ?, 'ACTIVE') RETURNING id",
                Long.class, phone, email, hash, name
            );
            jdbcTemplate.update(
                "INSERT INTO user_roles (user_id, role_id) SELECT ?, id FROM roles WHERE name = 'ROLE_CUSTOMER'",
                userId
            );
        } else {
            userId = ((Number) existing.get(0).get("id")).longValue();
            phone = (String) existing.get(0).get("phone_number");
            name = (String) existing.get(0).get("full_name");
        }
        List<String> roles = List.of("ROLE_CUSTOMER");
        String token = jwtService.generateToken(userId, phone, name, null, roles);
        return ApiResponse.ok(
            new LoginResponse(userId, name, phone, email, null, roles, token),
            "Google sign-in successful"
        );
    }
}
