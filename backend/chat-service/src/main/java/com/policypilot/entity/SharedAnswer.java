package com.policypilot.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "shared_answers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class SharedAnswer {
    @Id
    private String id;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String question;

    @Column(nullable = false, columnDefinition = "LONGTEXT")
    private String answer;

    @Column(columnDefinition = "LONGTEXT")
    private String citationsJson;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;
}
