package com.policypilot.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "discovered_urls")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class DiscoveredUrl {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    @Column(nullable = false)
    private String sourceId;
    
    @Column(nullable = false, length = 1000)
    private String url;
    
    @Column(nullable = false)
    private String status; // 'DISCOVERED', 'DOWNLOADED', 'FAILED', 'DUPLICATE'
    
    private Instant discoveredAt;
    
    @Column(length = 2000)
    private String errorMessage;
}
