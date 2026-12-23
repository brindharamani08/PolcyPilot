package com.policypilot.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;

@Entity
@Table(name = "citations")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Citation {
    @Id
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "message_id", nullable = false)
    @JsonIgnore
    private Message message;

    private String documentId;
    private String documentTitle;
    private int page;
    private int totalPages;

    @Column(columnDefinition = "TEXT")
    private String excerpt;

    private String sectionHeading;
    private String clauseNumber;

    @PrePersist
    void create() {
        if (id == null) {
            id = UUID.randomUUID().toString();
        }
    }
}
