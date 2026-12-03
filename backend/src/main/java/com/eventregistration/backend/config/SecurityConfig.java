package com.eventregistration.backend.config;

import com.eventregistration.backend.auth.*;
import com.eventregistration.backend.staff.StaffRepository;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.web.cors.*;
import java.time.Clock;
import java.util.*;

@Configuration
public class SecurityConfig {
    @Bean
    PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(12); }

    @Bean
    UserDetailsService staffUsers(StaffRepository staff, Environment environment) {
        return username -> staff.findByUsername(username.strip().toLowerCase(Locale.ROOT))
                .filter(user -> canSignIn(user.getUsername(), environment))
                .map(StaffPrincipal::new)
                .orElseThrow(() -> new UsernameNotFoundException("Invalid username or password"));
    }

    public static boolean isDemoAccount(String username) {
        return "demo.staff".equals(username) || "demo.organizer".equals(username) || "demo.door".equals(username);
    }

    public static boolean demoStaffEnabled(Environment environment) {
        return environment.getProperty("app.demo.staff-login", Boolean.class, false);
    }

    public static boolean canSignIn(String username, Environment environment) {
        return !environment.matchesProfiles("prod") || !isDemoAccount(username)
                || (demoStaffEnabled(environment) && !"demo.staff".equals(username));
    }

    @Bean
    CorsConfigurationSource corsConfigurationSource(@Value("${ALLOWED_ORIGINS:}") String origins) {
        var cors = new CorsConfiguration();
        cors.setAllowedOrigins(Arrays.stream(origins.split(",")).map(String::strip).filter(s -> !s.isEmpty()).toList());
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "OPTIONS"));
        cors.setAllowedHeaders(List.of("Content-Type", "X-CSRF-TOKEN"));
        cors.setExposedHeaders(List.of("Content-Disposition", "Retry-After"));
        cors.setAllowCredentials(true);
        cors.validateAllowCredentials();
        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);
        return source;
    }

    @Bean
    SecurityFilterChain security(HttpSecurity http, StaffRepository staff, Clock clock, Environment environment,
                                  CorsConfigurationSource corsConfigurationSource,
                                  @Value("${RATE_WINDOW_SECONDS:60}") int window,
                                  @Value("${RATE_LOOKUP_LIMIT:120}") int lookup,
                                  @Value("${RATE_LOGIN_LIMIT:40}") int login,
                                  @Value("${RATE_CHECKIN_LIMIT:180}") int checkIn) {
        return http.cors(cors -> cors.configurationSource(corsConfigurationSource))
                .addFilterBefore(new RequestLimits(clock, window, lookup, login, checkIn), UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(new StaffSessionFilter(staff, environment), AuthorizationFilter.class)
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, "/api/staff/check-in/events",
                                "/api/staff/events/{id}/check-in/count", "/api/auth/session")
                        .hasAnyRole("ORGANIZER", "DOOR_STAFF")
                        .requestMatchers(HttpMethod.POST, "/api/staff/events/{id}/check-in")
                        .hasAnyRole("ORGANIZER", "DOOR_STAFF")
                        .requestMatchers("/api/staff/**").hasRole("ORGANIZER")
                        .anyRequest().permitAll())
                .requestCache(cache -> cache.disable())
                .exceptionHandling(errors -> errors.authenticationEntryPoint(
                        (request, response, failure) -> response.setStatus(HttpServletResponse.SC_UNAUTHORIZED))
                        .accessDeniedHandler((request, response, failure) -> {
                            response.setStatus(403);
                            response.setContentType("application/json");
                            response.getWriter().write("{\"message\":\"Access denied\"}");
                        }))
                .formLogin(loginForm -> loginForm.loginProcessingUrl("/api/auth/login")
                        .successHandler((request, response, authentication) -> response.setStatus(204))
                        .failureHandler((request, response, failure) -> response.setStatus(401)))
                .logout(logout -> logout.logoutUrl("/api/auth/logout").deleteCookies("JSESSIONID")
                        .logoutSuccessHandler((request, response, authentication) -> response.setStatus(204)))
                .build();
    }
}
