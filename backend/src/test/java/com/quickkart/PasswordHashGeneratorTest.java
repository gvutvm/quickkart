package com.quickkart;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class PasswordHashGeneratorTest {
    @Test
    void generateHash() {
        System.out.println("GENERATED_HASH=" +
            new BCryptPasswordEncoder(12).encode("Admin@QuickKart2026"));
    }
}
