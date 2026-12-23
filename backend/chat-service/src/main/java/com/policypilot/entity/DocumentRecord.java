package com.policypilot.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;

@Entity
@Table(name = "documents")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DocumentRecord {
    @Id
    private String id; // Use String to keep it compatible with existing IDs if needed

    @Column(nullable = false, length = 255)
    private String title;

    private String regulator;
    private String category;
    private String repository;
    private LocalDate issueDate;
    private LocalDate effectiveDate;

    @Column(columnDefinition = "TEXT")
    private String description;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "document_keywords", joinColumns = @JoinColumn(name = "document_id"))
    @Column(name = "keyword")
    private List<String> keywords = new ArrayList<>();

    private int pages;
    private String fileType;
    private String status;
    private String storageKey;

    @Column(unique = true)
    private String checksum;
    
    private long size;
    private UUID uploadedBy;
    private Instant createdAt;
    private Instant updatedAt;

    // Crawler audit fields
    private String sourceUrl;
    private String downloadUrl;
    private String originalFilename;
    private Integer publicationYear;
    private Instant downloadTimestamp;
    private Instant indexingTimestamp;

    private String subcategory;
    private String officialSource;
    
    @Column(name = "version")
    private String version;

    private Boolean metadataManuallyEdited = false;
    private Instant metadataUpdatedAt;
    private String metadataUpdatedBy;

    private String previousDocumentId;
    private String extractionStatus;

    @Column(name = "workflow_vulnerability_score")
    private Integer workflowVulnerabilityScore;

    @Column(name = "workflow_vulnerability_level")
    private String workflowVulnerabilityLevel;

    @Column(name = "workflow_analysis_json", columnDefinition = "TEXT")
    private String workflowAnalysisJson;

    @Column(name = "workflow_analyzed_at")
    private java.time.Instant workflowAnalyzedAt;

    @Column(name = "workflow_analysis_provider")
    private String workflowAnalysisProvider;



    @PrePersist
    void create() {
        if (id == null) {
            id = UUID.randomUUID().toString();
        }
        createdAt = updatedAt = Instant.now();
    }

    @PreUpdate
    void update() {
        updatedAt = Instant.now();
    }
}
