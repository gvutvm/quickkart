package com.quickkart;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class QuickKartApplication {

    public static void main(String[] args) {
        SpringApplication.run(QuickKartApplication.class, args);
    }
}
