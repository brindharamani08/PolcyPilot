package com.policypilot.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.policypilot.entity.DocumentRecord;
import com.policypilot.dto.ApiResponse;
import com.policypilot.service.DocumentService;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.*;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/documents")
public class DocumentController {
    
    private final DocumentService service;
    private final ObjectMapper json;
    private final com.policypilot.service.WorkflowVulnerabilityService workflowVulnerabilityService;

    public DocumentController(DocumentService service, ObjectMapper json, com.policypilot.service.WorkflowVulnerabilityService workflowVulnerabilityService) {
        this.service = service;
        this.json = json;
        this.workflowVulnerabilityService = workflowVulnerabilityService;
    }

    @GetMapping
    public ApiResponse<Page<DocumentRecord>> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String repository,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String year,
            @RequestParam(required = false) String type,
            @PageableDefault(size = 12) Pageable p) {
        return ApiResponse.ok(service.searchFaceted(q, repository, category, year, type, p));
    }

    @GetMapping("/{id}")
    public ApiResponse<DocumentRecord> get(@PathVariable String id) {
        return ApiResponse.ok(service.get(id));
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<Resource> download(@PathVariable String id) {
        DocumentRecord doc = service.get(id);
        Resource r = service.download(id);
        String filename = doc.getStorageKey();
        if (filename != null && filename.length() > 37 && filename.charAt(36) == '-') {
            filename = filename.substring(37);
        } else {
            filename = doc.getTitle() + "." + (doc.getFileType() != null ? doc.getFileType().toLowerCase() : "pdf");
        }
        
        String contentType = "application/octet-stream";
        if (doc.getFileType() != null && doc.getFileType().equalsIgnoreCase("PDF")) {
            contentType = "application/pdf";
        }
        
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .body(r);
    }

    @GetMapping("/{id}/view")
    public ResponseEntity<Resource> view(@PathVariable String id) {
        DocumentRecord doc = service.get(id);
        Resource r = service.download(id);
        String filename = doc.getStorageKey();
        if (filename != null && filename.length() > 37 && filename.charAt(36) == '-') {
            filename = filename.substring(37);
        } else {
            filename = doc.getTitle() + "." + (doc.getFileType() != null ? doc.getFileType().toLowerCase() : "pdf");
        }
        
        String contentType = "application/octet-stream";
        if (doc.getFileType() != null && doc.getFileType().equalsIgnoreCase("PDF")) {
            contentType = "application/pdf";
        }
        
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .body(r);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<DocumentRecord>> upload(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestHeader("X-User-Roles") String rolesHeader,
            @RequestPart MultipartFile file,
            @RequestPart String metadata) throws Exception {
        
        verifyAdmin(rolesHeader);
        DocumentRecord record = json.readValue(metadata, DocumentRecord.class);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(service.upload(file, record, UUID.fromString(userIdHeader))));
    }

    @PostMapping(value = "/bulk", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<List<DocumentRecord>> bulk(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestHeader("X-User-Roles") String rolesHeader,
            @RequestPart MultipartFile file) {
        
        verifyAdmin(rolesHeader);
        return ApiResponse.ok(service.bulk(file, UUID.fromString(userIdHeader)));
    }

    @PutMapping("/{id}")
    public ApiResponse<DocumentRecord> update(
            @RequestHeader("X-User-Roles") String rolesHeader,
            @PathVariable String id,
            @RequestBody DocumentRecord r) {
        
        verifyAdmin(rolesHeader);
        return ApiResponse.ok(service.update(id, r));
    }

    @PutMapping("/{id}/metadata")
    public ApiResponse<DocumentRecord> updateMetadata(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestHeader("X-User-Roles") String rolesHeader,
            @PathVariable String id,
            @RequestBody com.policypilot.dto.MetadataUpdateRequest r) {
        
        verifyAdmin(rolesHeader);
        
        if (r.title() == null || r.title().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Title is required");
        }
        if (r.publicationYear() != null && (r.publicationYear() < 1800 || r.publicationYear() > 2100)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid publication year");
        }
        if (r.documentType() == null || r.documentType().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Document type is required");
        }
        if (r.sourceUrl() != null && !r.sourceUrl().isBlank()) {
            try {
                new java.net.URI(r.sourceUrl().trim());
            } catch (Exception e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid source URL syntax");
            }
        }
        
        try {
            DocumentRecord updated = service.updateMetadata(id, r, UUID.fromString(userIdHeader));
            return ApiResponse.ok(updated);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @RequestHeader("X-User-Roles") String rolesHeader,
            @PathVariable String id) {
        
        verifyAdmin(rolesHeader);
        service.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/scrape")
    public ResponseEntity<ApiResponse<List<DocumentRecord>>> scrape(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestHeader("X-User-Roles") String rolesHeader,
            @RequestBody Map<String, String> body) {
        
        verifyAdmin(rolesHeader);
        String sourceUrl = body.get("sourceUrl");
        List<DocumentRecord> result = service.scrape(sourceUrl, UUID.fromString(userIdHeader));
        String msg = result.isEmpty() 
            ? "No new documents found or all matched documents already existed."
            : "Successfully scraped and ingested " + result.size() + " new policy documents!";
        return ResponseEntity.ok(ApiResponse.ok(result, msg));
    }

    @GetMapping("/scrape/statistics")
    public ApiResponse<Map<String, Object>> getScrapeStatistics(
            @RequestHeader("X-User-Roles") String rolesHeader) {
        verifyAdmin(rolesHeader);
        return ApiResponse.ok(service.getScrapeStatistics());
    }

    @GetMapping("/sources")
    public ApiResponse<List<com.policypilot.entity.ScraperSource>> getSources(
            @RequestHeader("X-User-Roles") String rolesHeader) {
        verifyAdmin(rolesHeader);
        return ApiResponse.ok(service.getSources());
    }

    @PutMapping("/sources/{id}/toggle")
    public ResponseEntity<Void> toggleSource(
            @RequestHeader("X-User-Roles") String rolesHeader,
            @PathVariable String id,
            @RequestParam boolean enabled) {
        verifyAdmin(rolesHeader);
        service.toggleSource(id, enabled);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/sources/{id}/scrape")
    public ResponseEntity<Void> triggerBulkScrape(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestHeader("X-User-Roles") String rolesHeader,
            @PathVariable String id) {
        verifyAdmin(rolesHeader);
        service.triggerBulkScrape(id, UUID.fromString(userIdHeader));
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/sources/{id}/cancel")
    public ResponseEntity<Void> cancelScrape(
            @RequestHeader("X-User-Roles") String rolesHeader,
            @PathVariable String id) {
        verifyAdmin(rolesHeader);
        service.cancelScrape(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/sources/{id}/resume")
    public ResponseEntity<Void> resumeScrape(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestHeader("X-User-Roles") String rolesHeader,
            @PathVariable String id) {
        verifyAdmin(rolesHeader);
        service.resumeScrape(id, UUID.fromString(userIdHeader));
        return ResponseEntity.accepted().build();
    }


    @GetMapping("/sources/{id}/progress")
    public ApiResponse<com.policypilot.dto.ScraperProgress> getScrapeProgress(
            @RequestHeader("X-User-Roles") String rolesHeader,
            @PathVariable String id) {
        verifyAdmin(rolesHeader);
        return ApiResponse.ok(service.getScrapeProgress(id));
    }

    @PostMapping("/{id}/analyze-workflow")
    public ApiResponse<DocumentRecord> analyzeWorkflow(
            @RequestHeader("X-User-Roles") String rolesHeader,
            @PathVariable String id,
            @RequestParam(required = false, defaultValue = "false") boolean force) {
        verifyAdmin(rolesHeader);
        return ApiResponse.ok(workflowVulnerabilityService.analyzeWorkflow(id, force));
    }

    @PostMapping("/bulk-analyze-workflows")
    public ApiResponse<String> bulkAnalyzeWorkflows(
            @RequestHeader("X-User-Roles") String rolesHeader) {
        verifyAdmin(rolesHeader);
        workflowVulnerabilityService.bulkAnalyzeWorkflows();
        return ApiResponse.ok("Bulk workflow analysis triggered successfully.");
    }

    private void verifyAdmin(String rolesHeader) {
        if (rolesHeader == null || !rolesHeader.contains("ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: Admin role required");
        }
    }
}
