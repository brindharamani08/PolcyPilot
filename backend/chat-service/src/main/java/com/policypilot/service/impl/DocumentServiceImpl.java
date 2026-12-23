package com.policypilot.service.impl;

import com.policypilot.entity.DocumentPage;
import com.policypilot.entity.DocumentRecord;
import com.policypilot.entity.ScraperSource;
import com.policypilot.exception.ConflictException;
import com.policypilot.exception.NotFoundException;
import com.policypilot.repository.DocumentPageRepository;
import com.policypilot.repository.DocumentRecordRepository;
import com.policypilot.repository.ScraperSourceRepository;
import com.policypilot.dto.ScraperProgress;
import com.policypilot.entity.DiscoveredUrl;
import com.policypilot.repository.DiscoveredUrlRepository;
import com.policypilot.service.DocumentService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import jakarta.annotation.PostConstruct;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.LocalDate;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.springframework.web.client.RestTemplate;

@Service
public class DocumentServiceImpl implements DocumentService {

    private final DocumentRecordRepository repo;
    private final DocumentPageRepository pageRepo;
    private final ScraperSourceRepository sourceRepo;
    private final DiscoveredUrlRepository discoveredUrlRepo;
    private final Path root;
    private final RestTemplate restTemplate;
    private final Map<String, ScraperProgress> progressMap = new java.util.concurrent.ConcurrentHashMap<>();
    private final java.util.concurrent.ExecutorService crawlExecutor = java.util.concurrent.Executors.newFixedThreadPool(4);
    private final Map<String, java.util.concurrent.Future<?>> activeCrawlJobs = new java.util.concurrent.ConcurrentHashMap<>();
    private final Map<String, List<String>> robotsDisallowRules = new java.util.concurrent.ConcurrentHashMap<>();

    @Value("${app.gemini.key:}")
    private String geminiApiKey;

    public DocumentServiceImpl(
            DocumentRecordRepository repo,
            DocumentPageRepository pageRepo,
            ScraperSourceRepository sourceRepo,
            DiscoveredUrlRepository discoveredUrlRepo,
            @Value("${app.storage.root:./data/documents}") String rootPath) throws IOException {
        this.repo = repo;
        this.pageRepo = pageRepo;
        this.sourceRepo = sourceRepo;
        this.discoveredUrlRepo = discoveredUrlRepo;
        this.root = Paths.get(rootPath).toAbsolutePath().normalize();
        Files.createDirectories(this.root);
        
        org.springframework.http.client.SimpleClientHttpRequestFactory factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(10000); // 10 seconds
        factory.setReadTimeout(15000);    // 15 seconds
        this.restTemplate = new RestTemplate(factory);
    }

    private ScraperSource createSeed(String id, String name, String organization, String seedUrl, String allowedDomains, String category, int priority) {
        ScraperSource s = new ScraperSource();
        s.setId(id);
        s.setName(name);
        s.setOrganization(organization);
        s.setSeedUrl(seedUrl);
        s.setAllowedDomains(allowedDomains);
        s.setEnabled(true);
        s.setMaxDepth(2);
        s.setStatus("IDLE");
        s.setCategory(category);
        s.setPriority(priority);
        s.setOfficialDomain(allowedDomains.split(",")[0]);
        return s;
    }

    @PostConstruct
    public void seedSources() {
        List<ScraperSource> seeds = List.of(
            createSeed("ugc", "UGC Official Bulletins", "UGC", "https://www.ugc.gov.in/pdfnews.aspx", "ugc.gov.in,ugc.ac.in", "Regulations", 1),
            createSeed("aicte", "AICTE Approval Bulletins", "AICTE", "https://www.aicte-india.org/bulletins/circulars", "aicte-india.org", "Circulars", 1),
            createSeed("moe", "MoE Policies & Reports", "Ministry of Education", "https://www.education.gov.in/documents", "education.gov.in", "Policies", 1),
            createSeed("ncert", "NCERT Syllabus & Circulars", "NCERT", "https://ncert.nic.in/announcements.php", "ncert.nic.in", "Circulars", 2),
            createSeed("nta", "NTA Exam Rules & Policies", "NTA", "https://nta.ac.in/NoticeBoard", "nta.ac.in", "Circulars", 2),
            createSeed("naac", "NAAC Quality Guidelines", "NAAC", "http://www.naac.gov.in/index.php/decisions", "naac.gov.in", "Guidelines", 2),
            createSeed("nba", "NBA Accreditation Manuals", "NBA", "https://www.nbaind.org/circulars", "nbaind.org", "Guidelines", 2),
            createSeed("nirf", "NIRF Ranking Metrics", "NIRF", "https://www.nirfindia.org/", "nirfindia.org", "Guidelines", 3),
            createSeed("aishe", "AISHE Annual Survey Manuals", "AISHE", "https://aishe.gov.in/", "aishe.gov.in", "Guidelines", 3),
            createSeed("inflibnet", "INFLIBNET Access Rules", "INFLIBNET", "https://www.inflibnet.ac.in/", "inflibnet.ac.in", "Circulars", 3),
            createSeed("aiu", "AIU University Regulations", "AIU", "https://www.aiu.ac.in/", "aiu.ac.in", "Regulations", 2),
            createSeed("cbse", "CBSE Academic Notifications", "CBSE", "https://cbseacademic.nic.in/circulars.html", "cbseacademic.nic.in,cbse.gov.in", "Circulars", 2),
            createSeed("nios", "NIOS Examination Circulars", "NIOS", "https://www.nios.ac.in/announcements.aspx", "nios.ac.in", "Circulars", 3),
            createSeed("central_uni", "Central Universities Directives", "Central Universities", "https://www.du.ac.in/index.php?page=notifications", "du.ac.in,jnu.ac.in,bhu.ac.in", "Circulars", 2),
            createSeed("state_uni", "State Universities Bulletins", "State Universities", "https://www.annauniv.edu/academic_circulars.php", "annauniv.edu", "Circulars", 2),
            createSeed("iits", "IIT Council Guidelines", "IITs", "https://www.iitb.ac.in/en/activities/academic-calendar", "iitb.ac.in,iitd.ac.in,iitm.ac.in", "Guidelines", 2),
            createSeed("nits", "NIT Council Regulations", "NITs", "https://www.nitt.edu/home/administration/rules/", "nitt.edu", "Regulations", 3),
            createSeed("iiits", "IIIT Council Bulletins", "IIITs", "https://www.iiit.ac.in/", "iiit.ac.in", "Guidelines", 2),
            createSeed("iisers", "IISER Admission Circulars", "IISERs", "https://www.iiserb.ac.in/", "iiserb.ac.in", "Circulars", 3),
            createSeed("iims", "IIM Coordination Rules", "IIMs", "https://www.iima.ac.in/index.php/media/news", "iima.ac.in", "Guidelines", 3)
        );
        for (ScraperSource s : seeds) {
            if (!sourceRepo.existsById(s.getId())) {
                sourceRepo.save(s);
            }
        }
        selfHealPages();
    }

    private void selfHealPages() {
        new Thread(() -> {
            try {
                // Wait for a few seconds to let Hibernate stabilize
                Thread.sleep(4000);
                List<DocumentRecord> docs = repo.findAll();
                System.out.println("Self-heal: Scanning " + docs.size() + " documents for missing page indexing...");
                for (DocumentRecord d : docs) {
                    try {
                        if ("FAILED".equals(d.getExtractionStatus()) || "FAILED".equals(d.getStatus())) {
                            continue; // Skip already failed documents to avoid retry loops
                        }
                        
                        List<DocumentPage> pages = pageRepo.findByDocumentId(d.getId());
                        if (pages.isEmpty()) {
                            System.out.println("Self-heal: Document " + d.getTitle() + " (" + d.getId() + ") has 0 pages. Reparsing PDF...");
                            String filename = d.getStorageKey();
                            if (filename == null || filename.isBlank()) {
                                try (java.util.stream.Stream<Path> s = Files.list(this.root)) {
                                    Optional<Path> pathOpt = s.filter(p -> p.getFileName().toString().startsWith(d.getId())).findFirst();
                                    if (pathOpt.isPresent()) {
                                        filename = pathOpt.get().getFileName().toString();
                                    }
                                }
                            }
                            if (filename != null && !filename.isBlank()) {
                                Path filePath = this.root.resolve(filename);
                                if (Files.isRegularFile(filePath)) {
                                    byte[] bytes = Files.readAllBytes(filePath);
                                    try {
                                        saveDocumentPages(d, bytes);
                                        d.setStatus("ACTIVE");
                                        repo.save(d);
                                        System.out.println("Self-heal: Reparsed " + d.getTitle() + " successfully.");
                                    } catch (Exception parseEx) {
                                        System.err.println("Self-heal: Failed to parse document " + d.getTitle() + " (" + d.getId() + ") PDF contents: " + parseEx.getMessage());
                                        d.setExtractionStatus("FAILED");
                                        d.setStatus("FAILED");
                                        repo.save(d);
                                    }
                                } else {
                                    System.err.println("Self-heal: PDF file " + filename + " not found for document " + d.getTitle() + " (" + d.getId() + ")");
                                    d.setExtractionStatus("FAILED");
                                    d.setStatus("FAILED");
                                    repo.save(d);
                                }
                            } else {
                                System.err.println("Self-heal: No storage key or matching file found for document " + d.getTitle() + " (" + d.getId() + ")");
                                d.setExtractionStatus("FAILED");
                                d.setStatus("FAILED");
                                repo.save(d);
                            }
                        }
                    } catch (Exception docEx) {
                        System.err.println("Self-heal: Unexpected error processing document " + d.getTitle() + " (" + d.getId() + "): " + docEx.getMessage());
                    }
                }
            } catch (Exception e) {
                System.err.println("Self-heal pages execution failed completely: " + e.getMessage());
            }
        }).start();
    }

    @Override
    public Page<DocumentRecord> search(String q, String repository, String category, Pageable p) {
        String queryStr = (q == null || q.isBlank()) ? null : q.trim();
        String repoStr = (repository == null || repository.isBlank()) ? null : repository.trim();
        String catStr = (category == null || category.isBlank()) ? null : category.trim();
        
        return repo.search(queryStr, repoStr, catStr, p);
    }

    @Override
    public Page<DocumentRecord> searchFaceted(String q, String regulator, String category, String year, String type, Pageable p) {
        String queryStr = (q == null || q.isBlank()) ? null : q.trim();
        String regulatorStr = (regulator == null || regulator.isBlank()) ? null : regulator.trim();
        String catStr = (category == null || category.isBlank()) ? null : category.trim();
        String typeStr = (type == null || type.isBlank()) ? null : type.trim();
        
        Integer yearVal = null;
        Boolean earlier = null;
        if (year != null && !year.isBlank() && !year.equalsIgnoreCase("All Years")) {
            if (year.equalsIgnoreCase("Earlier")) {
                earlier = true;
            } else {
                try {
                    yearVal = Integer.parseInt(year.trim());
                    earlier = false;
                } catch (NumberFormatException e) {
                    // Ignore invalid format
                }
            }
        }
        
        return repo.searchFaceted(queryStr, regulatorStr, catStr, yearVal, earlier, typeStr, p);
    }

    @Override
    public DocumentRecord get(String id) {
        return repo.findById(id).orElseThrow(() -> new NotFoundException("Document not found"));
    }

    @Override
    public DocumentRecord upload(MultipartFile file, DocumentRecord m, UUID actor) {
        if (file.isEmpty()) {
            throw new IllegalArgumentException("File is empty");
        }
        try {
            byte[] bytes = file.getBytes();
            String checksum = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
            if (repo.findByChecksum(checksum).isPresent()) {
                throw new ConflictException("Document already exists");
            }
            m.setId(UUID.randomUUID().toString());
            m.setChecksum(checksum);
            m.setUploadedBy(actor);
            m.setSize(bytes.length);
            m.setFileType(Optional.ofNullable(file.getOriginalFilename())
                    .filter(n -> n.contains("."))
                    .map(n -> n.substring(n.lastIndexOf('.') + 1).toUpperCase())
                    .orElse("BIN"));
            m.setStatus("ACTIVE");
            m.setCreatedAt(Instant.now());
            m.setUpdatedAt(Instant.now());

            DocumentRecord saved = repo.save(m);
            String key = saved.getId() + "-" + safe(file.getOriginalFilename());
            Files.write(root.resolve(key), bytes, StandardOpenOption.CREATE_NEW);
            saved.setStorageKey(key);
            saved = repo.save(saved);
            
            // Save page-by-page text content
            saveDocumentPages(saved, bytes);
            
            return saved;
        } catch (Exception e) {
            throw new IllegalStateException("Could not store document", e);
        }
    }

    @Override
    public List<DocumentRecord> bulk(MultipartFile zip, UUID actor) {
        List<DocumentRecord> out = new ArrayList<>();
        try (ZipInputStream in = new ZipInputStream(zip.getInputStream())) {
            ZipEntry e;
            while ((e = in.getNextEntry()) != null) {
                if (e.isDirectory()) {
                    continue;
                }
                String originalFilename = Paths.get(e.getName()).getFileName().toString();
                Path target = root.resolve("bulk-" + UUID.randomUUID() + "-" + safe(originalFilename)).normalize();
                if (!target.startsWith(root)) {
                    throw new IllegalArgumentException("Unsafe ZIP entry");
                }
                Files.copy(in, target);
                byte[] bytes = Files.readAllBytes(target);
                
                String checksum = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
                if (repo.findByChecksum(checksum).isPresent()) {
                    Files.deleteIfExists(target);
                    continue;
                }
                
                DocumentRecord d = new DocumentRecord();
                d.setId(UUID.randomUUID().toString());
                d.setTitle(originalFilename);
                d.setUploadedBy(actor);
                d.setStatus("ACTIVE");
                d.setChecksum(checksum);
                d.setSize(bytes.length);
                d.setFileType(originalFilename.contains(".") ? originalFilename.substring(originalFilename.lastIndexOf('.') + 1).toUpperCase() : "PDF");
                d.setStorageKey(target.getFileName().toString());
                d.setCreatedAt(Instant.now());
                d.setUpdatedAt(Instant.now());
                d.setRegulator("Others");
                d.setCategory("Others");
                d.setIssueDate(LocalDate.now());
                d.setEffectiveDate(LocalDate.now());
                
                DocumentRecord saved = repo.save(d);
                saveDocumentPages(saved, bytes);
                
                out.add(saved);
            }
            return out;
        } catch (Exception ex) {
            throw new IllegalArgumentException("Invalid ZIP archive", ex);
        }
    }

    @Override
    public Resource download(String id) {
        DocumentRecord d = get(id);
        try {
            Path p = root.resolve(d.getStorageKey()).normalize();
            if (!p.startsWith(root) || !Files.isRegularFile(p)) {
                throw new NotFoundException("Document file not found");
            }
            return new UrlResource(p.toUri());
        } catch (java.net.MalformedURLException e) {
            throw new NotFoundException("Document file not found");
        }
    }

    @Override
    public DocumentRecord update(String id, DocumentRecord p) {
        DocumentRecord d = get(id);
        d.setTitle(p.getTitle());
        d.setRegulator(p.getRegulator());
        d.setCategory(p.getCategory());
        d.setRepository(p.getRepository());
        d.setDescription(p.getDescription());
        d.setKeywords(p.getKeywords());
        d.setIssueDate(p.getIssueDate());
        d.setEffectiveDate(p.getEffectiveDate());
        d.setUpdatedAt(Instant.now());
        
        return repo.save(d);
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public DocumentRecord updateMetadata(String id, com.policypilot.dto.MetadataUpdateRequest p, UUID actor) {
        DocumentRecord d = get(id);
        
        d.setTitle(p.title().trim());
        d.setDescription(p.description());
        d.setRegulator(p.regulator());
        d.setCategory(p.category());
        d.setSubcategory(p.subcategory());
        d.setPublicationYear(p.publicationYear());
        d.setFileType(p.documentType());
        d.setOfficialSource(p.officialSource());
        d.setVersion(p.version());
        
        if (p.status() != null && !p.status().isBlank()) {
            d.setStatus(p.status());
        }
        
        if (p.effectiveDate() != null && !p.effectiveDate().isBlank()) {
            try {
                d.setEffectiveDate(java.time.LocalDate.parse(p.effectiveDate().trim()));
            } catch (Exception e) {
                throw new IllegalArgumentException("Invalid effective date format: must be YYYY-MM-DD");
            }
        } else {
            d.setEffectiveDate(null);
        }
        
        if (p.sourceUrl() != null && !p.sourceUrl().isBlank()) {
            d.setSourceUrl(p.sourceUrl().trim());
        } else {
            d.setSourceUrl(null);
        }

        List<String> normKeywords = new ArrayList<>();
        if (p.keywords() != null) {
            for (String kw : p.keywords()) {
                if (kw != null) {
                    String norm = kw.trim().toLowerCase();
                    if (!norm.isEmpty() && !normKeywords.contains(norm)) {
                        normKeywords.add(norm);
                    }
                }
            }
        }
        d.setKeywords(normKeywords);

        d.setMetadataManuallyEdited(true);
        d.setMetadataUpdatedAt(Instant.now());
        d.setMetadataUpdatedBy(actor.toString());
        d.setUpdatedAt(Instant.now());

        return repo.save(d);
    }

    @Override
    public void delete(String id) {
        DocumentRecord d = get(id);
        
        // Delete related pages
        List<DocumentPage> pages = pageRepo.findByDocumentId(id);
        pageRepo.deleteAll(pages);
        
        repo.delete(d);
        try {
            if (d.getStorageKey() != null) {
                Files.deleteIfExists(root.resolve(d.getStorageKey()));
            }
        } catch (IOException ignored) {
        }
    }

    private String safe(String n) {
        return Optional.ofNullable(n)
                .orElse("document.bin")
                .replaceAll("[^A-Za-z0-9._-]", "_");
    }

    @Override
    public List<DocumentRecord> scrape(String sourceUrl, UUID actor) {
        if (sourceUrl == null || sourceUrl.isBlank()) {
            throw new IllegalArgumentException("Source URL is required");
        }

        // Validate approved regulatory sources
        String host = "";
        try {
            java.net.URI uri = new java.net.URI(sourceUrl);
            host = uri.getHost();
            if (host == null) {
                throw new IllegalArgumentException("Invalid URL format");
            }
        } catch (Exception e) {
            throw new IllegalArgumentException("Invalid URL: " + e.getMessage());
        }

        host = host.toLowerCase();
        boolean isApproved = host.endsWith(".gov.in") || host.endsWith(".nic.in") || 
                             host.endsWith(".ac.in") || host.endsWith(".edu.in") || 
                             host.endsWith(".edu") || host.equals("gov.in") || 
                             host.equals("nic.in") || host.equals("ac.in") || 
                             host.equals("edu.in") || host.equals("edu") ||
                             host.equals("localhost") || host.equals("127.0.0.1") ||
                             host.endsWith("ugc.gov.in") || host.endsWith("aicte-india.org");
        if (!isApproved) {
            throw new IllegalArgumentException("Access Denied: URL domain must belong to official educational or governmental sources (.gov.in, .nic.in, .ac.in, .edu.in, .edu)");
        }

        List<DocumentRecord> ingested = new ArrayList<>();
        try {
            java.net.URL urlObj = new java.net.URL(sourceUrl);
            logDnsResolution(urlObj.getHost());
            
            System.out.println("[CONNECTION START] Starting HTTP request for scrape URL: " + sourceUrl);
            long startScrape = System.currentTimeMillis();
            
            org.jsoup.nodes.Document doc = org.jsoup.Jsoup.connect(sourceUrl)
                    .userAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")
                    .timeout(15000) // 15 seconds connection timeout
                    .get();
            
            long elapsedScrape = System.currentTimeMillis() - startScrape;
            System.out.println("[HTTP REQUEST SUCCESS] Completed request for " + sourceUrl + " in " + elapsedScrape + " ms. Response Status: 200 OK");

            org.jsoup.select.Elements links = doc.select("a[href]");
            int count = 0;
            
            for (org.jsoup.nodes.Element link : links) {
                String absUrl = link.attr("abs:href");
                if (absUrl == null || !absUrl.toLowerCase().endsWith(".pdf")) {
                    continue;
                }
                
                // Limit to 5 PDF documents per scrape action to avoid timeout issues
                if (count >= 5) {
                    break;
                }

                try {
                    java.net.URL pdfUrlObj = new java.net.URL(absUrl);
                    logDnsResolution(pdfUrlObj.getHost());

                    System.out.println("[DOWNLOAD START] Starting download for PDF URL: " + absUrl);
                    long startDownload = System.currentTimeMillis();
                    
                    byte[] bytes;
                    java.net.HttpURLConnection conn = (java.net.HttpURLConnection) pdfUrlObj.openConnection();
                    conn.setConnectTimeout(10000); // 10 seconds connect timeout
                    conn.setReadTimeout(15000);    // 15 seconds read timeout
                    conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)");
                    try (java.io.InputStream in = conn.getInputStream();
                         java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream()) {
                        byte[] buffer = new byte[8192];
                        int bytesRead;
                        while ((bytesRead = in.read(buffer)) != -1) {
                            out.write(buffer, 0, bytesRead);
                        }
                        bytes = out.toByteArray();
                    } finally {
                        conn.disconnect();
                    }
                    
                    long elapsedDownload = System.currentTimeMillis() - startDownload;
                    if (bytes == null || bytes.length == 0) {
                        System.err.println("[DOWNLOAD FAILURE] Empty response from: " + absUrl + " after " + elapsedDownload + " ms");
                        continue;
                    }
                    System.out.println("[DOWNLOAD COMPLETE] Finished download for " + absUrl + " in " + elapsedDownload + " ms. Size: " + bytes.length + " bytes");

                    // Compute checksum
                    String checksum = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
                    if (repo.findByChecksum(checksum).isPresent()) {
                        System.out.println("Document with checksum " + checksum + " already exists. Skipping.");
                        continue;
                    }

                    // Parse first few pages text content to generate metadata via Gemini
                    String extractedText = "";
                    int pageCount = 1;
                    try (org.apache.pdfbox.pdmodel.PDDocument pdfDoc = org.apache.pdfbox.Loader.loadPDF(bytes)) {
                        pageCount = pdfDoc.getNumberOfPages();
                        org.apache.pdfbox.text.PDFTextStripper stripper = new org.apache.pdfbox.text.PDFTextStripper();
                        stripper.setEndPage(Math.min(3, pageCount));
                        extractedText = stripper.getText(pdfDoc);
                    } catch (Exception e) {
                        System.err.println("Could not read PDF structure: " + e.getMessage());
                    }

                    // Clean filename
                    String baseName = absUrl.substring(absUrl.lastIndexOf('/') + 1);
                    if (baseName.isBlank() || !baseName.contains(".")) {
                        baseName = "scraped_policy.pdf";
                    }

                    // Ask Gemini to extract metadata from the PDF text snippet
                    DocumentRecord metadata = generateMetadataUsingGemini(extractedText, baseName, host, pageCount);

                    // Complete other fields
                    metadata.setId(UUID.randomUUID().toString());
                    metadata.setChecksum(checksum);
                    metadata.setUploadedBy(actor);
                    metadata.setSize(bytes.length);
                    metadata.setFileType("PDF");
                    metadata.setStatus("ACTIVE");
                    metadata.setCreatedAt(Instant.now());
                    metadata.setUpdatedAt(Instant.now());

                    // Save entity
                    DocumentRecord saved = repo.save(metadata);
                    
                    // Save file binary on disk
                    String storageKey = saved.getId() + "-" + safe(baseName);
                    Files.write(root.resolve(storageKey), bytes, StandardOpenOption.CREATE_NEW);
                    saved.setStorageKey(storageKey);
                    saved = repo.save(saved);
                    
                    // Extract and save page-by-page text content
                    saveDocumentPages(saved, bytes);
                    
                    ingested.add(saved);
                    count++;
                } catch (Exception e) {
                    System.err.println("[DOWNLOAD TIMEOUT/FAILURE] Failed to process scraped PDF link: " + absUrl + " due to: " + e.getMessage());
                }
            }
        } catch (Exception e) {
            System.err.println("[SCRAPE TIMEOUT/FAILURE] Scraper failed to load page: " + e.getMessage());
            throw new IllegalStateException("Scraper failed to load page: " + e.getMessage(), e);
        }

        return ingested;
    }

    private DocumentRecord generateMetadataUsingGemini(String text, String filename, String host, int pageCount) {
        DocumentRecord meta = new DocumentRecord();
        meta.setPages(pageCount);
        meta.setRegulator("UGC");
        if (host.contains("aicte")) {
            meta.setRegulator("AICTE");
        } else if (host.contains("kce")) {
            meta.setRegulator("KCE");
        }
        meta.setCategory("Regulations");
        meta.setIssueDate(LocalDate.now());
        meta.setEffectiveDate(LocalDate.now());

        // Default Title / Description
        String cleanTitle = filename.replace(".pdf", "").replace("_", " ").replace("-", " ");
        meta.setTitle(cleanTitle);
        meta.setDescription("Scraped regulatory policy document from " + host);
        meta.setKeywords(Arrays.asList("scraped", "policy", meta.getRegulator().toLowerCase()));

        if (geminiApiKey == null || geminiApiKey.trim().isEmpty() || text.trim().isEmpty()) {
            return meta;
        }

        try {
            String url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=" + geminiApiKey;
            Map<String, Object> requestBody = new HashMap<>();
            
            Map<String, Object> systemInstructionMap = new HashMap<>();
            Map<String, Object> systemParts = new HashMap<>();
            systemParts.put("text", "You are an educational policy analyzer. Analyze the given text snippet from a policy PDF and return a JSON metadata object with strictly matching fields:\n" +
                                   "{\n" +
                                   "  \"title\": \"Clear, official, title of the policy (up to 200 chars)\",\n" +
                                   "  \"description\": \"A professional, concise summary of this policy (1-2 sentences)\",\n" +
                                   "  \"category\": \"Choose one: Regulations, Guidelines, Policies, Student Welfare, Faculty Rules, Academic Regulations\",\n" +
                                   "  \"keywords\": [\"List at least 10 high-density relevant search keywords for RAG, e.g. compliance, ugc, curriculum, etc.\"]\n" +
                                   "}\n" +
                                   "Output ONLY the JSON object. Do not include markdown wraps like ```json.");
            systemInstructionMap.put("parts", List.of(systemParts));
            requestBody.put("systemInstruction", systemInstructionMap);

            List<Map<String, Object>> contents = new ArrayList<>();
            Map<String, Object> userContent = new HashMap<>();
            userContent.put("role", "user");
            Map<String, String> userPart = new HashMap<>();
            userPart.put("text", "Filename: " + filename + "\nText snippet:\n" + text.substring(0, Math.min(2000, text.length())));
            userContent.put("parts", List.of(userPart));
            contents.add(userContent);
            requestBody.put("contents", contents);

            @SuppressWarnings("unchecked")
            Map<?, ?> response = restTemplate.postForObject(url, requestBody, Map.class);
            if (response != null && response.containsKey("candidates")) {
                List<?> candidates = (List<?>) response.get("candidates");
                if (!candidates.isEmpty()) {
                    Map<?, ?> candidate = (Map<?, ?>) candidates.get(0);
                    Map<?, ?> content = (Map<?, ?>) candidate.get("content");
                    List<?> parts = (List<?>) content.get("parts");
                    if (!parts.isEmpty()) {
                        Map<?, ?> part = (Map<?, ?>) parts.get(0);
                        String responseText = (String) part.get("text");
                        if (responseText != null && !responseText.isBlank()) {
                            // Simple JSON parsing
                            String jsonStr = responseText.trim();
                            if (jsonStr.startsWith("```")) {
                                int firstBrace = jsonStr.indexOf('{');
                                int lastBrace = jsonStr.lastIndexOf('}');
                                if (firstBrace != -1 && lastBrace != -1) {
                                    jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);
                                }
                            }
                            
                            // Let's use ObjectMapper to parse the JSON string
                            com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
                            Map<?, ?> parsed = mapper.readValue(jsonStr, Map.class);
                            
                            if (parsed.containsKey("title") && parsed.get("title") != null) {
                                meta.setTitle((String) parsed.get("title"));
                            }
                            if (parsed.containsKey("description") && parsed.get("description") != null) {
                                meta.setDescription((String) parsed.get("description"));
                            }
                            if (parsed.containsKey("category") && parsed.get("category") != null) {
                                meta.setCategory((String) parsed.get("category"));
                            }
                            if (parsed.containsKey("keywords") && parsed.get("keywords") instanceof List) {
                                List<String> kws = new ArrayList<>();
                                for (Object k : (List<?>) parsed.get("keywords")) {
                                    kws.add(String.valueOf(k));
                                }
                                if (!kws.isEmpty()) {
                                    meta.setKeywords(kws);
                                }
                            }
                        }
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("Failed to parse Gemini response for policy scraping metadata. Using defaults: " + e.getMessage());
        }

        return meta;
    }

    private String detectSectionHeading(String text) {
        if (text == null || text.isBlank()) return null;
        java.util.regex.Pattern p = java.util.regex.Pattern.compile(
            "(?i)\\b(Section\\s+[0-9IVXLCDM]+[A-Z]?|Chapter\\s+[IVXLCDM0-9]+|Regulation\\s+[0-9]+|Rule\\s+[0-9]+|Article\\s+[0-9]+)\\b"
        );
        java.util.regex.Matcher m = p.matcher(text);
        if (m.find()) {
            return m.group(1).trim();
        }
        return null;
    }

    private String detectClauseNumber(String text) {
        if (text == null || text.isBlank()) return null;
        java.util.regex.Pattern p = java.util.regex.Pattern.compile(
            "(?i)\\b(Clause\\s+[0-9]+(\\.[0-9]+)*|\\b[0-9]+\\.[0-9]+(\\.[0-9]+)*\\b)"
        );
        java.util.regex.Matcher m = p.matcher(text);
        if (m.find()) {
            return m.group(1).trim();
        }
        return null;
    }

    private void saveDocumentPages(DocumentRecord saved, byte[] bytes) throws Exception {
        if (bytes == null || bytes.length == 0) return;
        try (org.apache.pdfbox.pdmodel.PDDocument pdfDoc = org.apache.pdfbox.Loader.loadPDF(bytes)) {
            saveDocumentPagesFromDoc(saved, pdfDoc);
        }
    }

    private void saveDocumentPagesFromFile(DocumentRecord saved, Path filePath) throws Exception {
        try (org.apache.pdfbox.pdmodel.PDDocument pdfDoc = org.apache.pdfbox.Loader.loadPDF(filePath.toFile())) {
            saveDocumentPagesFromDoc(saved, pdfDoc);
        }
    }

    private void saveDocumentPagesFromDoc(DocumentRecord saved, org.apache.pdfbox.pdmodel.PDDocument pdfDoc) throws Exception {
        int pageCount = pdfDoc.getNumberOfPages();
        org.apache.pdfbox.text.PDFTextStripper stripper = new org.apache.pdfbox.text.PDFTextStripper();
        StringBuilder totalText = new StringBuilder();

        for (int pageNum = 1; pageNum <= pageCount; pageNum++) {
            stripper.setStartPage(pageNum);
            stripper.setEndPage(pageNum);
            String pageText = stripper.getText(pdfDoc);
            String content = pageText != null ? pageText.trim() : "";
            totalText.append(content);

            DocumentPage docPage = new DocumentPage();
            docPage.setDocument(saved);
            docPage.setPageNumber(pageNum);
            docPage.setContent(content);
            docPage.setSectionHeading(detectSectionHeading(content));
            docPage.setClauseNumber(detectClauseNumber(content));
            pageRepo.save(docPage);
        }

        saved.setPages(pageCount);
        if (totalText.toString().trim().isEmpty()) {
            saved.setExtractionStatus("OCR_REQUIRED");
        } else {
            saved.setExtractionStatus("SUCCESS");
        }
        repo.save(saved);
    }

    @Override
    public List<ScraperSource> getSources() {
        return sourceRepo.findAll();
    }

    @Override
    public void toggleSource(String id, boolean enabled) {
        ScraperSource src = sourceRepo.findById(id).orElseThrow(() -> new NotFoundException("Source not found"));
        src.setEnabled(enabled);
        sourceRepo.save(src);
    }

    private void updateDbProgress(String sourceId, ScraperProgress progress, String status, Instant endTime) {
        Optional<ScraperSource> opt = sourceRepo.findById(sourceId);
        if (opt.isPresent()) {
            ScraperSource src = opt.get();
            src.setStatus(status);
            src.setDocumentsDiscovered(progress.getDiscovered());
            src.setDocumentsDownloaded(progress.getDownloaded());
            src.setDocumentsProcessed(progress.getProcessed());
            src.setDuplicates(progress.getDuplicates());
            src.setFailures(progress.getFailed());
            src.setStartTime(progress.getStartTime());
            src.setCompletionTime(endTime);
            if (endTime != null) {
                src.setLastCrawledAt(endTime);
            }
            src.setCurrentDocument(progress.getCurrentDocument());
            src.setCurrentUrl(progress.getCurrentUrl());
            src.setRetryCount(progress.getRetryCount());
            src.setHttpStatus(progress.getHttpStatus());
            src.setErrorMessage(progress.getErrorMessage());
            
            double pct = 0.0;
            if (progress.getDiscovered() > 0) {
                pct = ((double) progress.getProcessed() / progress.getDiscovered()) * 100.0;
            }
            src.setPercentage(pct);
            progress.setPercentage(pct);
            
            sourceRepo.save(src);
        }
    }

    @Override
    public ScraperProgress getScrapeProgress(String sourceId) {
        if (progressMap.containsKey(sourceId)) {
            return progressMap.get(sourceId);
        }
        
        Optional<ScraperSource> opt = sourceRepo.findById(sourceId);
        if (opt.isPresent()) {
            ScraperSource src = opt.get();
            ScraperProgress progress = new ScraperProgress();
            progress.setSourceId(src.getId());
            progress.setSourceName(src.getName());
            progress.setStatus(src.getStatus() != null ? src.getStatus() : "IDLE");
            progress.setDiscovered(src.getDocumentsDiscovered());
            progress.setDownloaded(src.getDocumentsDownloaded());
            progress.setProcessed(src.getDocumentsProcessed());
            progress.setDuplicates(src.getDuplicates());
            progress.setFailed(src.getFailures());
            progress.setPercentage(src.getPercentage());
            progress.setCurrentDocument(src.getCurrentDocument());
            progress.setStartTime(src.getStartTime());
            progress.setEndTime(src.getCompletionTime());
            progress.setErrorMessage(src.getErrorMessage());
            return progress;
        }
        
        ScraperProgress p = new ScraperProgress();
        p.setSourceId(sourceId);
        p.setSourceName("Unknown");
        p.setStatus("IDLE");
        p.setCurrentDocument("");
        p.setPercentage(0.0);
        return p;
    }

    @Override
    public void triggerBulkScrape(String sourceId, java.util.UUID actor) {
        ScraperSource src = sourceRepo.findById(sourceId).orElseThrow(() -> new NotFoundException("Source not found"));
        if (!src.isEnabled()) {
            throw new IllegalStateException("Source is disabled");
        }
        
        if (activeCrawlJobs.containsKey(sourceId)) {
            throw new IllegalStateException("Scrape job is already running for this source");
        }
        
        ScraperProgress progress = progressMap.get(sourceId);
        if (progress == null || !"CRAWLING".equals(progress.getStatus())) {
            progress = new ScraperProgress();
            progress.setSourceId(sourceId);
            progress.setSourceName(src.getName());
            progress.setStatus("CRAWLING");
            progress.setStartTime(Instant.now());
            progressMap.put(sourceId, progress);
            
            updateDbProgress(sourceId, progress, "CRAWLING", null);
            
            final ScraperProgress finalProgress = progress;
            java.util.concurrent.Future<?> future = crawlExecutor.submit(() -> {
                try {
                    crawlAndIngest(src, finalProgress, actor);
                    if ("CANCELLED".equals(finalProgress.getStatus())) {
                        updateDbProgress(sourceId, finalProgress, "CANCELLED", Instant.now());
                    } else if ("FAILED".equals(finalProgress.getStatus())) {
                        updateDbProgress(sourceId, finalProgress, "FAILED", Instant.now());
                    } else {
                        finalProgress.setStatus("COMPLETED");
                        finalProgress.setEndTime(Instant.now());
                        finalProgress.setPercentage(100.0);
                        updateDbProgress(sourceId, finalProgress, "COMPLETED", Instant.now());
                    }
                } catch (Exception ex) {
                    System.err.println("Crawling failed for source " + sourceId + ": " + ex.getMessage());
                    finalProgress.setStatus("FAILED");
                    finalProgress.setErrorMessage(ex.getMessage());
                    finalProgress.setEndTime(Instant.now());
                    updateDbProgress(sourceId, finalProgress, "FAILED", Instant.now());
                } finally {
                    progressMap.remove(sourceId);
                    activeCrawlJobs.remove(sourceId);
                }
            });
            activeCrawlJobs.put(sourceId, future);
        }
    }

    @Override
    public void cancelScrape(String sourceId) {
        java.util.concurrent.Future<?> future = activeCrawlJobs.remove(sourceId);
        if (future != null) {
            future.cancel(true);
        }
        
        Optional<ScraperSource> opt = sourceRepo.findById(sourceId);
        if (opt.isPresent()) {
            ScraperSource src = opt.get();
            src.setStatus("CANCELLED");
            src.setErrorMessage("Crawling cancelled by administrator");
            sourceRepo.save(src);
            
            ScraperProgress progress = progressMap.get(sourceId);
            if (progress != null) {
                progress.setStatus("CANCELLED");
                progress.setErrorMessage("Crawling cancelled by administrator");
            }
        }
    }

    @Override
    public void resumeScrape(String sourceId, java.util.UUID actor) {
        triggerBulkScrape(sourceId, actor);
    }

    private void crawlAndIngest(ScraperSource src, ScraperProgress progress, java.util.UUID actor) throws Exception {
        // 1. Fetch previous discovery states for resumability
        List<DiscoveredUrl> historical = discoveredUrlRepo.findBySourceId(src.getId());
        Set<String> visited = new HashSet<>();
        Queue<String> queue = new LinkedList<>();
        
        for (DiscoveredUrl dUrl : historical) {
            String normUrl = normalizeUrl(dUrl.getUrl());
            visited.add(normUrl);
            if ("DISCOVERED".equals(dUrl.getStatus()) && !normUrl.endsWith(".pdf")) {
                queue.add(dUrl.getUrl());
            }
        }
        
        // 2. Download any pending PDFs discovered in the previous session
        for (DiscoveredUrl dUrl : historical) {
            if ("DISCOVERED".equals(dUrl.getStatus()) && dUrl.getUrl().toLowerCase().endsWith(".pdf")) {
                if (Thread.currentThread().isInterrupted()) {
                    progress.setStatus("CANCELLED");
                    progress.setErrorMessage("Crawling cancelled by administrator");
                    return;
                }
                try {
                    progress.setCurrentDocument(dUrl.getUrl());
                    updateDbProgress(src.getId(), progress, "CRAWLING", null);
                    
                    ingestPdfFromUrl(dUrl.getUrl(), src, progress, actor);
                    
                    dUrl.setStatus("DOWNLOADED");
                    discoveredUrlRepo.save(dUrl);
                } catch (Exception e) {
                    dUrl.setStatus("FAILED");
                    dUrl.setErrorMessage(e.getMessage());
                    discoveredUrlRepo.save(dUrl);
                    
                    progress.setFailed(progress.getFailed() + 1);
                    updateDbProgress(src.getId(), progress, "CRAWLING", null);
                }
            }
        }
        
        // 3. Queue seed URL if queue is empty and seed is not visited
        if (queue.isEmpty()) {
            String seed = src.getSeedUrl();
            String normSeed = normalizeUrl(seed);
            if (!visited.contains(normSeed)) {
                queue.add(seed);
                visited.add(normSeed);
                
                DiscoveredUrl seedDUrl = new DiscoveredUrl();
                seedDUrl.setSourceId(src.getId());
                seedDUrl.setUrl(seed);
                seedDUrl.setStatus("DISCOVERED");
                seedDUrl.setDiscoveredAt(Instant.now());
                discoveredUrlRepo.save(seedDUrl);
            }
        }
        
        int depth = 0;
        int maxDepth = src.getMaxDepth() > 0 ? src.getMaxDepth() : 3;
        int maxUrls = 100;
        
        while (!queue.isEmpty() && progress.getDiscovered() < maxUrls) {
            if (Thread.currentThread().isInterrupted()) {
                progress.setStatus("CANCELLED");
                progress.setErrorMessage("Crawling cancelled by administrator");
                return;
            }

            int levelSize = queue.size();
            for (int i = 0; i < levelSize; i++) {
                if (Thread.currentThread().isInterrupted()) {
                    progress.setStatus("CANCELLED");
                    progress.setErrorMessage("Crawling cancelled by administrator");
                    return;
                }

                String currentUrl = queue.poll();
                if (currentUrl == null) continue;

                try {
                    Thread.sleep(500);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                    progress.setStatus("CANCELLED");
                    return;
                }

                if (!isAllowedByRobotsTxt(currentUrl)) {
                    System.out.println("Crawl blocked by robots.txt: " + currentUrl);
                    continue;
                }

                try {
                    org.jsoup.nodes.Document doc = org.jsoup.Jsoup.connect(currentUrl)
                        .userAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) PolicyPilotBot/1.0")
                        .timeout(10000)
                        .followRedirects(true)
                        .get();

                    org.jsoup.select.Elements links = doc.select("a[href]");
                    for (org.jsoup.nodes.Element link : links) {
                        if (Thread.currentThread().isInterrupted()) {
                            progress.setStatus("CANCELLED");
                            progress.setErrorMessage("Crawling cancelled by administrator");
                            return;
                        }

                        String absUrl = link.absUrl("href");
                        if (absUrl == null || absUrl.isEmpty()) continue;

                        int hashIdx = absUrl.indexOf("#");
                        if (hashIdx != -1) {
                            absUrl = absUrl.substring(0, hashIdx);
                        }

                        String normUrl = normalizeUrl(absUrl);
                        if (!isValidDomain(absUrl, src)) {
                            continue;
                        }

                        String lowerUrl = absUrl.toLowerCase();
                        if (lowerUrl.endsWith(".png") || lowerUrl.endsWith(".jpg") || lowerUrl.endsWith(".jpeg") || 
                            lowerUrl.endsWith(".gif") || lowerUrl.endsWith(".css") || lowerUrl.endsWith(".js") || 
                            lowerUrl.endsWith(".zip") || lowerUrl.endsWith(".tar.gz") || lowerUrl.endsWith(".mp4") ||
                            lowerUrl.endsWith(".mp3") || lowerUrl.endsWith(".svg")) {
                            continue;
                        }

                        if (lowerUrl.contains("/login") || lowerUrl.contains("/signin") || 
                            lowerUrl.contains("/auth") || lowerUrl.contains("/oauth") || lowerUrl.contains("/signup")) {
                            continue;
                        }

                        if (visited.contains(normUrl)) {
                            continue;
                        }

                        visited.add(normUrl);

                        DiscoveredUrl dUrl = new DiscoveredUrl();
                        dUrl.setSourceId(src.getId());
                        dUrl.setUrl(absUrl);
                        dUrl.setStatus("DISCOVERED");
                        dUrl.setDiscoveredAt(Instant.now());
                        discoveredUrlRepo.save(dUrl);

                        progress.setDiscovered(progress.getDiscovered() + 1);
                        updateDbProgress(src.getId(), progress, "CRAWLING", null);

                        boolean isPdfLink = lowerUrl.endsWith(".pdf");
                        boolean isDocLink = lowerUrl.endsWith(".doc") || lowerUrl.endsWith(".docx");
                        boolean isPotentialDoc = isPdfLink || isDocLink ||
                                                 lowerUrl.contains("download") ||
                                                 lowerUrl.contains("attachment") ||
                                                 lowerUrl.contains("file") ||
                                                 lowerUrl.contains("pdf") ||
                                                 link.text().toLowerCase().contains("pdf") ||
                                                 link.text().toLowerCase().contains("download") ||
                                                 link.attr("class").toLowerCase().contains("download") ||
                                                 link.attr("id").toLowerCase().contains("download");

                        if (isPotentialDoc) {
                            try {
                                progress.setCurrentDocument(absUrl);
                                updateDbProgress(src.getId(), progress, "CRAWLING", null);

                                ingestPdfFromUrl(absUrl, src, progress, actor);

                                dUrl.setStatus("DOWNLOADED");
                                discoveredUrlRepo.save(dUrl);
                            } catch (IllegalArgumentException e) {
                                System.out.println("Skipped potential document URL (not a valid PDF/Word doc): " + absUrl + " - " + e.getMessage());
                                dUrl.setStatus("SKIPPED");
                                dUrl.setErrorMessage(e.getMessage());
                                discoveredUrlRepo.save(dUrl);
                                
                                if (depth < maxDepth) {
                                    queue.add(absUrl);
                                }
                            } catch (Exception e) {
                                System.err.println("Could not ingest document " + absUrl + ": " + e.getMessage());
                                dUrl.setStatus("FAILED");
                                dUrl.setErrorMessage(e.getMessage());
                                discoveredUrlRepo.save(dUrl);

                                progress.setFailed(progress.getFailed() + 1);
                                updateDbProgress(src.getId(), progress, "CRAWLING", null);
                            }
                        } else {
                            if (depth < maxDepth) {
                                queue.add(absUrl);
                            }
                        }
                        
                        if (progress.getDiscovered() >= maxUrls) {
                            break;
                        }
                    }
                } catch (org.jsoup.HttpStatusException ex) {
                    System.err.println("HTTP error fetching URL " + currentUrl + ": " + ex.getStatusCode());

                    Optional<DiscoveredUrl> dOpt = discoveredUrlRepo.findBySourceIdAndUrl(src.getId(), currentUrl);
                    if (dOpt.isPresent()) {
                        DiscoveredUrl dUrl = dOpt.get();
                        dUrl.setStatus("FAILED");
                        if (ex.getStatusCode() == 403 || ex.getStatusCode() == 401) {
                            dUrl.setErrorMessage("BLOCKED_BY_SOURCE");
                            progress.setErrorMessage("BLOCKED_BY_SOURCE");
                        } else {
                            dUrl.setErrorMessage("HTTP " + ex.getStatusCode());
                        }
                        discoveredUrlRepo.save(dUrl);
                    }
                } catch (Exception e) {
                    System.err.println("Failed to fetch crawler URL: " + currentUrl + " - " + e.getMessage());

                    Optional<DiscoveredUrl> dOpt = discoveredUrlRepo.findBySourceIdAndUrl(src.getId(), currentUrl);
                    if (dOpt.isPresent()) {
                        DiscoveredUrl dUrl = dOpt.get();
                        dUrl.setStatus("FAILED");
                        dUrl.setErrorMessage(e.getMessage());
                        discoveredUrlRepo.save(dUrl);
                    }
                }
            }
            depth++;
            if (depth > maxDepth) break;
        }
    }

    private void ingestPdfFromUrl(String pdfUrl, ScraperSource src, ScraperProgress progress, java.util.UUID actor) throws Exception {
        if (src != null) {
            src.setStatus("DOWNLOADING");
            src.setCurrentDocument(pdfUrl.substring(pdfUrl.lastIndexOf('/') + 1));
            sourceRepo.save(src);
        }
        if (progress != null) {
            progress.setStatus("DOWNLOADING");
            progress.setCurrentDocument(pdfUrl.substring(pdfUrl.lastIndexOf('/') + 1));
            updateDbProgress(src.getId(), progress, "DOWNLOADING", null);
        }

        DownloadResult download = downloadFileStreaming(pdfUrl, src, progress);
        Path tempFile = download.tempFile;
        String checksum = download.checksum;
        long size = download.size;
        String contentType = download.contentType;

        // Verify magic bytes
        byte[] magic = new byte[4];
        try (java.io.InputStream is = Files.newInputStream(tempFile)) {
            is.read(magic);
        }

        String docType = "PDF";
        if (magic[0] == 0x25 && magic[1] == 0x50 && magic[2] == 0x44 && magic[3] == 0x46) {
            docType = "PDF";
        } else if (magic[0] == 0x50 && magic[1] == 0x4B && magic[2] == 0x03 && magic[3] == 0x04) {
            docType = "DOCX";
        } else if (magic[0] == (byte)0xD0 && magic[1] == (byte)0xCF && magic[2] == 0x11 && magic[3] == (byte)0xE0) {
            docType = "DOC";
        } else {
            // Check if HTML
            byte[] fileSnippet = new byte[100];
            try (java.io.InputStream is = Files.newInputStream(tempFile)) {
                is.read(fileSnippet);
            }
            String snippetStr = new String(fileSnippet, StandardCharsets.UTF_8).toLowerCase();
            if (snippetStr.contains("<html") || snippetStr.contains("<!doctype html") || snippetStr.contains("<body")) {
                Files.deleteIfExists(tempFile);
                throw new IllegalArgumentException("HTML/text returned instead of valid document");
            }
            docType = "PDF"; // default fallback or try parsing it
        }

        // Duplicate Check
        if (repo.findByChecksum(checksum).isPresent()) {
            if (progress != null) {
                progress.setDuplicates(progress.getDuplicates() + 1);
                progress.setProcessed(progress.getProcessed() + 1);
                updateDbProgress(src.getId(), progress, "CRAWLING", null);
            }
            if (src != null) {
                src.setStatus("DUPLICATE");
                sourceRepo.save(src);
            }
            Files.deleteIfExists(tempFile);
            System.out.println("Document with checksum " + checksum + " already exists. Skipping.");
            return;
        }

        java.util.List<DocumentRecord> urlDocs = repo.findByDownloadUrl(pdfUrl);
        String fileName = pdfUrl.substring(pdfUrl.lastIndexOf('/') + 1);
        if (fileName.isEmpty() || !fileName.contains(".")) {
            fileName = "downloaded_policy." + docType.toLowerCase();
        }

        // Check if we need to copy manually edited metadata
        boolean preserveManuallyEdited = false;
        DocumentRecord docToCopyFrom = null;
        for (DocumentRecord oldDoc : urlDocs) {
            if (Boolean.TRUE.equals(oldDoc.getMetadataManuallyEdited())) {
                preserveManuallyEdited = true;
                docToCopyFrom = oldDoc;
            }
        }

        DocumentRecord metadata = new DocumentRecord();
        metadata.setRegulator(src.getOrganization());
        metadata.setCategory(src.getCategory() != null ? src.getCategory() : "Regulations");
        metadata.setSourceUrl(src.getSeedUrl());
        metadata.setDownloadUrl(pdfUrl);
        metadata.setOriginalFilename(fileName);

        if (preserveManuallyEdited && docToCopyFrom != null) {
            metadata.setTitle(docToCopyFrom.getTitle());
            metadata.setDescription(docToCopyFrom.getDescription());
            metadata.setCategory(docToCopyFrom.getCategory());
            metadata.setKeywords(docToCopyFrom.getKeywords());
            metadata.setIssueDate(docToCopyFrom.getIssueDate());
            metadata.setEffectiveDate(docToCopyFrom.getEffectiveDate());
            metadata.setMetadataManuallyEdited(true);
            metadata.setPages(docToCopyFrom.getPages());
        } else {
            // Parse first few pages of PDF directly from temp file to get text for Gemini
            String extractedText = "";
            int pageCount = 1;
            if ("PDF".equals(docType)) {
                try (org.apache.pdfbox.pdmodel.PDDocument pdfDoc = org.apache.pdfbox.Loader.loadPDF(tempFile.toFile())) {
                    pageCount = pdfDoc.getNumberOfPages();
                    org.apache.pdfbox.text.PDFTextStripper stripper = new org.apache.pdfbox.text.PDFTextStripper();
                    stripper.setEndPage(Math.min(3, pageCount));
                    extractedText = stripper.getText(pdfDoc);
                } catch (Exception e) {
                    System.err.println("Could not read PDF structure: " + e.getMessage());
                }
            }
            
            DocumentRecord metaGemini = generateMetadataUsingGemini(extractedText, fileName, src.getOfficialDomain(), pageCount);
            metadata.setTitle(metaGemini.getTitle());
            metadata.setDescription(metaGemini.getDescription());
            metadata.setKeywords(metaGemini.getKeywords());
            metadata.setIssueDate(metaGemini.getIssueDate());
            metadata.setEffectiveDate(metaGemini.getEffectiveDate());
            metadata.setPages(pageCount);
        }

        metadata.setId(UUID.randomUUID().toString());
        metadata.setChecksum(checksum);
        metadata.setUploadedBy(actor);
        metadata.setSize(size);
        metadata.setFileType(docType);
        metadata.setStatus("ACTIVE");
        metadata.setCreatedAt(Instant.now());
        metadata.setUpdatedAt(Instant.now());
        metadata.setDownloadTimestamp(Instant.now());
        metadata.setIndexingTimestamp(Instant.now());

        java.util.regex.Matcher matcher = java.util.regex.Pattern.compile("\\b(20\\d{2})\\b").matcher(fileName);
        if (matcher.find()) {
            metadata.setPublicationYear(Integer.parseInt(matcher.group(1)));
        } else {
            metadata.setPublicationYear(LocalDate.now().getYear());
        }

        // Link previous versions
        for (DocumentRecord oldDoc : urlDocs) {
            if ("ACTIVE".equals(oldDoc.getStatus()) && !Boolean.TRUE.equals(oldDoc.getMetadataManuallyEdited())) {
                oldDoc.setStatus("SUPERSEDED");
                repo.save(oldDoc);
                metadata.setPreviousDocumentId(oldDoc.getId());

                String oldVer = oldDoc.getVersion();
                if (oldVer == null || oldVer.isBlank()) {
                    metadata.setVersion("v2.0");
                } else {
                    try {
                        String cleanVer = oldVer.toLowerCase().replaceAll("[^0-9.]", "");
                        double val = Double.parseDouble(cleanVer);
                        metadata.setVersion("v" + (val + 1.0));
                    } catch (Exception e) {
                        metadata.setVersion(oldVer + ".1");
                    }
                }
            }
        }
        if (metadata.getVersion() == null) {
            metadata.setVersion("v1.0");
        }

        DocumentRecord saved = repo.save(metadata);

        // Move to permanent storage atomically
        String storageKey = saved.getId() + "-" + safe(fileName);
        Path permanentPath = root.resolve(storageKey);
        try {
            Files.move(tempFile, permanentPath, java.nio.file.StandardCopyOption.ATOMIC_MOVE, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
        } catch (Exception e) {
            Files.move(tempFile, permanentPath, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
        }
        saved.setStorageKey(storageKey);
        saved = repo.save(saved);

        if (src != null) {
            src.setStatus("PROCESSING");
            sourceRepo.save(src);
        }
        if (progress != null) {
            progress.setStatus("PROCESSING");
            updateDbProgress(src.getId(), progress, "PROCESSING", null);
        }

        if ("PDF".equals(docType)) {
            saveDocumentPagesFromFile(saved, permanentPath);
        } else {
            DocumentPage docPage = new DocumentPage();
            docPage.setDocument(saved);
            docPage.setPageNumber(1);
            docPage.setContent("Indexed " + docType + " document content placeholder.");
            pageRepo.save(docPage);

            saved.setPages(1);
            saved.setExtractionStatus("SUCCESS");
            repo.save(saved);
        }

        long dbPageCount = pageRepo.findByDocumentId(saved.getId()).size();
        long pageCount = saved.getPages();
        if (dbPageCount != pageCount) {
            saved.setStatus("INDEX_FAILED");
            repo.save(saved);
            throw new IllegalStateException("Database page count (" + dbPageCount + ") does not match actual page count (" + pageCount + ")");
        }

        if (progress != null) {
            progress.setDownloaded(progress.getDownloaded() + 1);
            progress.setProcessed(progress.getProcessed() + 1);
            updateDbProgress(src.getId(), progress, "CRAWLING", null);
        }
        if (src != null) {
            src.setStatus("PROCESSED");
            sourceRepo.save(src);
        }
    }

    private boolean isValidDomain(String urlString, ScraperSource src) {
        try {
            java.net.URI uri = new java.net.URI(urlString);
            String host = uri.getHost();
            if (host == null) return false;
            host = host.toLowerCase();
            
            if (host.equals("localhost") || host.equals("127.0.0.1")) {
                return true;
            }

            if (src == null) return false;

            String official = src.getOfficialDomain();
            if (official == null || official.isBlank()) {
                try {
                    official = new java.net.URI(src.getSeedUrl()).getHost();
                } catch (Exception e) {
                    return false;
                }
            }
            if (official == null) return false;
            official = official.toLowerCase().trim();

            if (host.equals(official) || host.endsWith("." + official)) {
                String[] approvedSuffixes = { ".gov.in", ".nic.in", ".ac.in", ".edu.in", ".edu" };
                for (String suffix : approvedSuffixes) {
                    if (official.endsWith(suffix)) {
                        return true;
                    }
                }
            }
            
            if (src.getAllowedDomains() != null && !src.getAllowedDomains().isBlank()) {
                for (String domain : src.getAllowedDomains().split(",")) {
                    String d = domain.trim().toLowerCase();
                    if (host.equals(d) || host.endsWith("." + d)) {
                        return true;
                    }
                }
            }
            
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    private String normalizeUrl(String urlString) {
        if (urlString == null) return null;
        try {
            java.net.URL url = new java.net.URL(urlString);
            String protocol = url.getProtocol().toLowerCase();
            String host = url.getHost().toLowerCase();
            int port = url.getPort();
            String path = url.getPath();
            String query = url.getQuery();
            
            String portStr = "";
            if (port != -1 && !(protocol.equals("http") && port == 80) && !(protocol.equals("https") && port == 443)) {
                portStr = ":" + port;
            }
            
            if (path != null) {
                path = path.replaceAll("/{2,}", "/");
                if (path.endsWith("/") && path.length() > 1) {
                    path = path.substring(0, path.length() - 1);
                }
            } else {
                path = "";
            }
            
            String queryStr = "";
            if (query != null && !query.isEmpty()) {
                String[] params = query.split("&");
                Arrays.sort(params);
                queryStr = "?" + String.join("&", params);
            }
            
            return protocol + "://" + host + portStr + path + queryStr;
        } catch (Exception e) {
            String cleaned = urlString.trim().toLowerCase();
            int hash = cleaned.indexOf("#");
            if (hash != -1) {
                cleaned = cleaned.substring(0, hash);
            }
            if (cleaned.endsWith("/")) {
                cleaned = cleaned.substring(0, cleaned.length() - 1);
            }
            return cleaned;
        }
    }

    private boolean isPdf(byte[] bytes) {
        if (bytes == null || bytes.length < 4) return false;
        return bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46; // %PDF
    }

    private boolean isDoc(byte[] bytes) {
        if (bytes == null || bytes.length < 8) return false;
        return bytes[0] == (byte) 0xD0 && bytes[1] == (byte) 0xCF && bytes[2] == 0x11 && bytes[3] == (byte) 0xE0 &&
               bytes[4] == (byte) 0xA1 && bytes[5] == (byte) 0xB1 && bytes[6] == 0x1A && bytes[7] == (byte) 0xE1;
    }

    private boolean isDocx(byte[] bytes) {
        if (bytes == null || bytes.length < 4) return false;
        return bytes[0] == 0x50 && bytes[1] == 0x4B && bytes[2] == 0x03 && bytes[3] == 0x04;
    }

    private boolean isHtml(byte[] bytes) {
        if (bytes == null || bytes.length < 15) return false;
        String prefix = new String(bytes, 0, Math.min(100, bytes.length)).toLowerCase().trim();
        return prefix.contains("<!doctype html") || prefix.contains("<html") || prefix.contains("<head") || prefix.contains("<body");
    }

    private boolean isAllowedByRobotsTxt(String urlString) {
        try {
            java.net.URL url = new java.net.URL(urlString);
            String host = url.getHost().toLowerCase();
            String protocol = url.getProtocol();
            
            if (host.equals("localhost") || host.equals("127.0.0.1")) {
                return true;
            }
            
            List<String> disallows = robotsDisallowRules.computeIfAbsent(host, h -> {
                List<String> rules = new ArrayList<>();
                try {
                    String robotsUrl = protocol + "://" + host + "/robots.txt";
                    java.net.URLConnection conn = new java.net.URL(robotsUrl).openConnection();
                    conn.setRequestProperty("User-Agent", "PolicyPilotBot/1.0");
                    conn.setConnectTimeout(5000);
                    conn.setReadTimeout(5000);
                    
                    try (java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(conn.getInputStream()))) {
                        String line;
                        boolean isTargetUserAgent = false;
                        while ((line = reader.readLine()) != null) {
                            line = line.trim().toLowerCase();
                            if (line.startsWith("user-agent:")) {
                                String ua = line.substring(11).trim();
                                if (ua.equals("*") || ua.contains("policypilotbot")) {
                                    isTargetUserAgent = true;
                                } else {
                                    isTargetUserAgent = false;
                                }
                            } else if (isTargetUserAgent && line.startsWith("disallow:")) {
                                String path = line.substring(9).trim();
                                if (!path.isEmpty()) {
                                    rules.add(path);
                                }
                             }
                        }
                    }
                } catch (Exception e) {
                }
                return rules;
            });

            String path = url.getPath();
            if (path == null || path.isEmpty()) {
                path = "/";
            }
            for (String disallow : disallows) {
                if (path.startsWith(disallow) || disallow.equals("/")) {
                    return false;
                }
            }
            return true;
        } catch (Exception e) {
            return true;
        }
    }

    private static class DownloadResult {
        Path tempFile;
        String checksum;
        long size;
        String contentType;
    }

    private boolean isPrivateOrLoopbackIp(String host) {
        try {
            java.net.InetAddress[] addresses = java.net.InetAddress.getAllByName(host);
            for (java.net.InetAddress addr : addresses) {
                if (addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress() || addr.isAnyLocalAddress()) {
                    return true;
                }
                byte[] ip = addr.getAddress();
                if (ip.length == 4) {
                    int a = ip[0] & 0xFF;
                    int b = ip[1] & 0xFF;
                    if (a == 10) return true;
                    if (a == 172 && (b >= 16 && b <= 31)) return true;
                    if (a == 192 && b == 168) return true;
                    if (a == 0) return true;
                    if (a == 169 && b == 254) return true;
                }
            }
            return false;
        } catch (Exception e) {
            return true;
        }
    }

    private String followRedirectsAndValidate(String initialUrl, ScraperSource src) throws Exception {
        String current = initialUrl;
        int hops = 0;
        while (hops < 5) {
            java.net.URL url = new java.net.URL(current);
            String host = url.getHost();
            if (host == null) {
                throw new IllegalArgumentException("Invalid URL host");
            }
            if (isPrivateOrLoopbackIp(host)) {
                throw new SecurityException("Access Denied: Private network access is prohibited");
            }
            if (!isValidDomain(current, src)) {
                throw new SecurityException("Access Denied: URL domain is not whitelisted");
            }

            java.net.HttpURLConnection conn = (java.net.HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(15000);
            conn.setRequestMethod("GET");
            conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) PolicyPilotBot/1.0");

            int status = conn.getResponseCode();
            if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isBlank()) {
                    break;
                }
                java.net.URL redir = new java.net.URL(url, loc);
                current = redir.toString();
                hops++;
            } else {
                conn.disconnect();
                break;
            }
        }
        return current;
    }

    private DownloadResult downloadFileStreaming(String urlStr, ScraperSource src, ScraperProgress progress) throws Exception {
        int attempts = 3;
        Random random = new Random();

        for (int attempt = 1; attempt <= attempts; attempt++) {
            if (src != null) {
                src.setRetryCount(attempt - 1);
                src.setCurrentUrl(urlStr);
                sourceRepo.save(src);
            }
            if (progress != null) {
                progress.setRetryCount(attempt - 1);
                progress.setCurrentUrl(urlStr);
                updateDbProgress(src.getId(), progress, "DOWNLOADING", null);
            }

            java.net.HttpURLConnection conn = null;
            Path tempFile = null;
            try {
                String finalUrl = followRedirectsAndValidate(urlStr, src);

                java.net.URL url = new java.net.URL(finalUrl);
                conn = (java.net.HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) PolicyPilotBot/1.0");

                int status = conn.getResponseCode();
                if (src != null) {
                    src.setHttpStatus(status);
                    sourceRepo.save(src);
                }
                if (progress != null) {
                    progress.setHttpStatus(status);
                    updateDbProgress(src.getId(), progress, "DOWNLOADING", null);
                }

                if (status != 200) {
                    if (status == 429 || status >= 500) {
                        String retryAfter = conn.getHeaderField("Retry-After");
                        long sleepMs = (1 << attempt) * 1000L + random.nextInt(1000);
                        if (retryAfter != null && !retryAfter.isBlank()) {
                            try {
                                sleepMs = Long.parseLong(retryAfter.trim()) * 1000L;
                            } catch (NumberFormatException ignored) {}
                        }
                        System.out.println("Transient HTTP " + status + " on download. Retrying in " + (sleepMs / 1000) + "s... (" + attempt + "/" + attempts + ")");
                        Thread.sleep(sleepMs);
                        continue;
                    } else {
                        throw new java.io.IOException("HTTP error: " + status);
                    }
                }

                String contentType = conn.getContentType();
                tempFile = Files.createTempFile("crawler_download_", ".tmp");

                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                long size = 0;
                boolean magicChecked = false;

                try (java.io.InputStream in = new java.io.BufferedInputStream(conn.getInputStream());
                     java.io.OutputStream out = new java.io.BufferedOutputStream(Files.newOutputStream(tempFile))) {

                    byte[] buffer = new byte[8192];
                    int bytesRead;

                    while ((bytesRead = in.read(buffer)) != -1) {
                        out.write(buffer, 0, bytesRead);
                        digest.update(buffer, 0, bytesRead);
                        size += bytesRead;

                        if (!magicChecked && size >= 4) {
                            byte[] magic = new byte[4];
                            try (java.io.InputStream tis = Files.newInputStream(tempFile)) {
                                tis.read(magic);
                            }
                            boolean isPdf = (magic[0] == 0x25 && magic[1] == 0x50 && magic[2] == 0x44 && magic[3] == 0x46);
                            if (!isPdf && (urlStr.toLowerCase().endsWith(".pdf") || (contentType != null && contentType.toLowerCase().contains("pdf")))) {
                                throw new IllegalArgumentException("Invalid magic bytes: File is not a valid PDF document (masquerading HTML/error page)");
                            }
                            magicChecked = true;
                        }
                    }
                }

                if (size == 0) {
                    throw new java.io.IOException("Downloaded file is empty");
                }

                String checksum = HexFormat.of().formatHex(digest.digest());

                DownloadResult res = new DownloadResult();
                res.tempFile = tempFile;
                res.checksum = checksum;
                res.size = size;
                res.contentType = contentType;
                return res;

            } catch (Exception e) {
                if (tempFile != null) {
                    try {
                        Files.deleteIfExists(tempFile);
                    } catch (Exception ignored) {}
                }
                if (attempt == attempts || (e instanceof SecurityException) || (e instanceof IllegalArgumentException)) {
                    throw e;
                }
                long sleepMs = (1 << attempt) * 1000L + random.nextInt(1000);
                System.err.println("Transient download error: " + e.getMessage() + ". Retrying in " + (sleepMs / 1000) + "s... (" + attempt + "/" + attempts + ")");
                Thread.sleep(sleepMs);
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
        }
        throw new java.io.IOException("Failed after maximum retry attempts");
    }

    private byte[] downloadWithRetry(String urlStr) throws Exception {
        int attempts = 3;
        int delaySec = 2;
        for (int i = 1; i <= attempts; i++) {
            try {
                java.net.URLConnection conn = new java.net.URL(urlStr).openConnection();
                conn.setRequestProperty("User-Agent", "PolicyPilotBot/1.0");
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(15000);
                try (java.io.InputStream in = conn.getInputStream()) {
                    return in.readAllBytes();
                }
            } catch (Exception e) {
                if (i == attempts) throw e;
                System.out.println("Download failed for " + urlStr + ". Retrying in " + delaySec + "s... (Attempt " + i + "/" + attempts + ")");
                Thread.sleep(delaySec * 1000L);
                delaySec *= 2;
            }
        }
        throw new java.io.IOException("Failed after retry attempts");
    }

    @org.springframework.context.event.EventListener(org.springframework.boot.context.event.ApplicationReadyEvent.class)
    @org.springframework.transaction.annotation.Transactional
    public void cleanupInterruptedCrawls() {
        System.out.println("Startup: scanning for interrupted crawler sources...");
        List<ScraperSource> sources = sourceRepo.findAll();
        for (ScraperSource src : sources) {
            if ("CRAWLING".equals(src.getStatus())) {
                src.setStatus("FAILED");
                src.setErrorMessage("Crawl job was interrupted by server restart");
                sourceRepo.save(src);
                System.out.println("Interrupted crawler source reset: " + src.getName());
            }
        }
    }

    @Override
    public Map<String, Object> getScrapeStatistics() {
        List<ScraperSource> allSources = sourceRepo.findAll();
        long sourcesCount = allSources.size();
        long urlsDiscovered = 0;
        long documentsDownloaded = 0;
        long documentsProcessed = 0;
        long duplicates = 0;
        long failures = 0;
        
        for (ScraperSource s : allSources) {
            urlsDiscovered += s.getDocumentsDiscovered();
            documentsDownloaded += s.getDocumentsDownloaded();
            documentsProcessed += s.getDocumentsProcessed();
            duplicates += s.getDuplicates();
            failures += s.getFailures();
        }
        
        long totalInDatabase = repo.countByStatus("ACTIVE");
        
        Map<String, Object> stats = new HashMap<>();
        stats.put("sources", sourcesCount);
        stats.put("urlsDiscovered", urlsDiscovered);
        stats.put("documentsDownloaded", documentsDownloaded);
        stats.put("documentsProcessed", documentsProcessed);
        stats.put("documentsIndexed", totalInDatabase);
        stats.put("duplicates", duplicates);
        stats.put("failures", failures);
        stats.put("unsupported", 0);
        stats.put("totalDocumentsInDatabase", totalInDatabase);
        
        return stats;
    }

    private void logDnsResolution(String host) {
        long start = System.currentTimeMillis();
        System.out.println("[DNS RESOLUTION] Starting resolution for host: " + host);
        try {
            java.net.InetAddress[] ips = java.net.InetAddress.getAllByName(host);
            long elapsed = System.currentTimeMillis() - start;
            System.out.println("[DNS RESOLUTION] Resolved " + host + " in " + elapsed + " ms to:");
            for (java.net.InetAddress ip : ips) {
                System.out.println("  - " + ip.getHostAddress());
            }
        } catch (Exception e) {
            long elapsed = System.currentTimeMillis() - start;
            System.err.println("[DNS RESOLUTION] Failed to resolve " + host + " after " + elapsed + " ms. Error: " + e.getMessage());
        }
    }
}
