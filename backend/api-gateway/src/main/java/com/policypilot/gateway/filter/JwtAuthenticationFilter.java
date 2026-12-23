package com.policypilot.gateway.filter;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.List;

@Component
public class JwtAuthenticationFilter implements GlobalFilter, Ordered {

    private final SecretKey key;
    
    // Paths that do not require JWT authentication
    private static final List<String> OPEN_PATHS = List.of(
        "/api/v1/auth/register",
        "/api/v1/auth/login",
        "/api/v1/auth/verify-email",
        "/api/v1/auth/resend-verification",
        "/api/v1/auth/forgot-password",
        "/api/v1/auth/reset-password",
        "/api/v1/auth/refresh",
        "/api/v1/auth/login/verify"
    );

    public JwtAuthenticationFilter(@Value("${app.jwt.secret:change-this-to-a-base64-secret-with-at-least-32-bytes}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        
        // Skip validation for CORS preflight (OPTIONS) requests
        if (org.springframework.http.HttpMethod.OPTIONS.equals(request.getMethod())) {
            return chain.filter(exchange);
        }

        String path = request.getURI().getPath();

        // Skip validation for public user avatar images (used in img HTML tags)
        if (org.springframework.http.HttpMethod.GET.equals(request.getMethod()) && path.startsWith("/api/v1/profile/avatar/")) {
            return chain.filter(exchange);
        }

        // Skip validation for document viewing/downloading GET requests (so iframes load without CORS/Authorization headers)
        if (org.springframework.http.HttpMethod.GET.equals(request.getMethod()) && 
            path.startsWith("/api/v1/documents/") && 
            (path.endsWith("/view") || path.endsWith("/download"))) {
            return chain.filter(exchange);
        }

        // Skip validation for public shared answers GET requests
        if (org.springframework.http.HttpMethod.GET.equals(request.getMethod()) && 
            path.startsWith("/api/v1/conversations/shared/")) {
            return chain.filter(exchange);
        }

        // 1. Skip validation for open paths, actuator, or swagger documentation
        if (isOpenPath(path) || path.contains("/actuator") || path.contains("/v3/api-docs") || path.contains("/swagger-ui")) {
            return chain.filter(exchange);
        }

        // 2. Extract Authorization Header
        String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return onError(exchange, "Missing or invalid Authorization header", HttpStatus.UNAUTHORIZED);
        }

        String token = authHeader.substring(7);

        try {
            // 3. Parse and validate the JWT token
            Claims claims = Jwts.parser()
                    .verifyWith(key)
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();

            String userId = claims.getSubject();
            String email = claims.get("email", String.class);
            List<?> rolesList = claims.get("roles", List.class);
            String roles = rolesList != null ? String.join(",", rolesList.stream().map(Object::toString).toList()) : "";

            // 4. Mutate request to add custom user headers for downstream services
            ServerHttpRequest mutatedRequest = request.mutate()
                    .header("X-User-Id", userId)
                    .header("X-User-Email", email)
                    .header("X-User-Roles", roles)
                    .build();

            return chain.filter(exchange.mutate().request(mutatedRequest).build());

        } catch (Exception e) {
            return onError(exchange, "JWT token validation failed: " + e.getMessage(), HttpStatus.UNAUTHORIZED);
        }
    }

    private boolean isOpenPath(String path) {
        return OPEN_PATHS.stream().anyMatch(path::equalsIgnoreCase);
    }

    private Mono<Void> onError(ServerWebExchange exchange, String err, HttpStatus status) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(status);
        
        // Echo the Origin header for CORS support in error responses
        String origin = exchange.getRequest().getHeaders().getFirst("Origin");
        if (origin != null) {
            response.getHeaders().add("Access-Control-Allow-Origin", origin);
            response.getHeaders().add("Access-Control-Allow-Credentials", "true");
            response.getHeaders().add("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Requested-With");
            response.getHeaders().add("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
        }
        
        response.getHeaders().add("Content-Type", "application/json");
        String body = String.format("{\"error\":\"%s\",\"status\":%d}", err, status.value());
        return response.writeWith(Mono.just(response.bufferFactory().wrap(body.getBytes(StandardCharsets.UTF_8))));
    }

    @Override
    public int getOrder() {
        return -1; // Execute early in filter chain
    }
}
