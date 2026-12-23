package com.policypilot.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notifications")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Notification {
    @Id
    private UUID id;

    @ManyToOne(optional = false)
    private User user;

    private String type;
    private String title;

    @Column(columnDefinition = "TEXT")
    private String body;

    private Instant readAt;
    private Instant createdAt;

    @PrePersist
    void create() {
        id = id == null ? UUID.randomUUID() : id;
        createdAt = Instant.now();
    }
}
