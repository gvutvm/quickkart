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
}
