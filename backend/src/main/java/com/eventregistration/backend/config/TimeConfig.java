package com.eventregistration.backend.config;

import org.springframework.context.annotation.*;
import java.time.*;

@Configuration
public class TimeConfig {
    public static final ZoneId MANILA = ZoneId.of("Asia/Manila");

    @Bean
    Clock clock() {
        return Clock.system(MANILA);
    }
}
