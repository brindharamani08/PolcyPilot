package com.policypilot.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.util.*;

@Entity
@Table(name = "messages")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Message {
    @Id
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "conversation_id", nullable = false)
    @JsonIgnore
    private Conversation conversation;

    @Column(nullable = false, length = 20)
    private String role; // "user" or "assistant"

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "image_url", columnDefinition = "LONGTEXT")
    private String imageUrl;

    @OneToMany(mappedBy = "message", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    private List<Citation> citations = new ArrayList<>();

    private Instant createdAt;

    @Column(name = "suggestions", columnDefinition = "TEXT")
    @JsonIgnore
    private String suggestions;

    public List<String> getSuggestions() {
        if (suggestions == null || suggestions.isBlank()) {
            return Collections.emptyList();
        }
        return Arrays.asList(suggestions.split("\\|\\|\\|"));
    }

    public void setSuggestions(List<String> list) {
        if (list == null || list.isEmpty()) {
            this.suggestions = null;
        } else {
            this.suggestions = String.join("|||", list);
        }
    }

    @PrePersist
    void create() {
        if (id == null) {
            id = "m-" + System.currentTimeMillis() + "-" + UUID.randomUUID().toString().substring(0, 8);
        }
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}
