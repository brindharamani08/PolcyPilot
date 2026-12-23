package com.policypilot.service;

import com.policypilot.entity.DocumentRecord;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.*;
import org.springframework.web.multipart.MultipartFile;
import java.util.*;

public interface DocumentService {
    Page<DocumentRecord> search(String q, String repository, String category, Pageable pageable);
    Page<DocumentRecord> searchFaceted(String q, String regulator, String category, String year, String type, Pageable pageable);
    DocumentRecord get(String id);
    DocumentRecord upload(MultipartFile file, DocumentRecord metadata, UUID actor);
    List<DocumentRecord> bulk(MultipartFile zip, UUID actor);
    Resource download(String id);
    DocumentRecord update(String id, DocumentRecord patch);
    DocumentRecord updateMetadata(String id, com.policypilot.dto.MetadataUpdateRequest patch, UUID actor);
    void delete(String id);
    List<DocumentRecord> scrape(String url, UUID actor);
    
    // Scraper Source registry methods
    List<com.policypilot.entity.ScraperSource> getSources();
    void toggleSource(String id, boolean enabled);
    void triggerBulkScrape(String sourceId, UUID actor);
    void cancelScrape(String sourceId);
    void resumeScrape(String sourceId, UUID actor);
    com.policypilot.dto.ScraperProgress getScrapeProgress(String sourceId);
    Map<String, Object> getScrapeStatistics();
}
