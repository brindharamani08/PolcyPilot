package com.policypilot.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "refresh_tokens")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class RefreshToken {
    @Id
    private UUID id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "token_hash", nullable = false, unique = true, length = 64)
    private String tokenHash;

    private Instant expiresAt;
    private Instant revokedAt;
    private Instant createdAt;

    @PrePersist
    void create() {
        id = id == null ? UUID.randomUUID() : id;
        createdAt = Instant.now();
    }
}
