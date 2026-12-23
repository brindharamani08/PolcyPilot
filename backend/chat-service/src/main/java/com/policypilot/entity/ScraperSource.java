package com.policypilot.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "scraper_sources")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ScraperSource {
    @Id
    private String id;
    
    @Column(nullable = false)
    private String name;
    
    @Column(nullable = false)
    private String organization;
    
    @Column(nullable = false, length = 500)
    private String seedUrl;
    
    private String allowedDomains;
    private boolean enabled;
    private int maxDepth;
    
    private Instant lastCrawledAt;
    private String status;

    // Progress metrics
    private int documentsDiscovered;
    private int documentsDownloaded;
    private int documentsProcessed;
    private int duplicates;
    private int failures;
    private double percentage;
    private Instant startTime;
    private Instant completionTime;
    private String currentDocument;
    private String currentUrl;
    private int retryCount;
    private int httpStatus;

    // Metadata
    private String category;
    private int priority;
    private String officialDomain;

    @Column(length = 2000)
    private String errorMessage;
}
