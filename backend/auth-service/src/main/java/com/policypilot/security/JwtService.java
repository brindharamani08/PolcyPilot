package com.policypilot.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class JwtService {
    private final SecretKey key;
    private final long minutes;

    public JwtService(
        @Value("${app.jwt.secret:change-this-to-a-base64-secret-with-at-least-32-bytes}") String secret,
        @Value("${app.jwt.access-minutes:15}") long minutes
    ) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.minutes = minutes;
    }

    public String issue(UUID id, String email, Collection<String> roles) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(id.toString())
                .claim("email", email)
                .claim("roles", roles)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(minutes, ChronoUnit.MINUTES)))
                .signWith(key)
                .compact();
    }

    public Claims parse(String token) {
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public long expiresSeconds() {
        return minutes * 60;
    }
}
