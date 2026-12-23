package com.policypilot.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "feedback")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Feedback {
    @Id
    private UUID id;

    @ManyToOne(optional = false)
    private User user;

    private int rating;
    private String category;

    @Column(columnDefinition = "TEXT")
    private String message;

    private String status = "OPEN";
    private Instant createdAt;

    @PrePersist
    void create() {
        id = id == null ? UUID.randomUUID() : id;
        createdAt = Instant.now();
    }
}
