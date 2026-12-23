package com.policypilot.controller;

import com.policypilot.entity.Conversation;
import com.policypilot.entity.Message;
import com.policypilot.entity.SharedAnswer;
import com.policypilot.repository.SharedAnswerRepository;
import com.policypilot.dto.ApiResponse;
import com.policypilot.service.ConversationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.data.domain.*;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/conversations")
public class ConversationController {
    
    private final ConversationService service;
    private final SharedAnswerRepository sharedAnswers;
    private final ObjectMapper json;

    public ConversationController(ConversationService service, SharedAnswerRepository sharedAnswers, ObjectMapper json) {
        this.service = service;
        this.sharedAnswers = sharedAnswers;
        this.json = json;
    }

    record Title(String title) {}
    record Pin(boolean pinned) {}
    record MessageRequest(String content, String imageUrl) {}
    public record CitationDto(String documentId, String title, int page, int totalPages, String sectionHeading, String clauseNumber) {}

    @GetMapping
    public ApiResponse<Page<Conversation>> list(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PageableDefault(size = 20) Pageable p) {
        return ApiResponse.ok(service.list(UUID.fromString(userIdHeader), p));
    }

    @PostMapping
    public ApiResponse<Conversation> create(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestBody(required = false) Title r) {
        return ApiResponse.ok(service.create(UUID.fromString(userIdHeader), r == null ? null : r.title()));
    }

    @GetMapping("/{cid}")
    public ApiResponse<Conversation> get(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable String cid) {
        return ApiResponse.ok(service.get(UUID.fromString(userIdHeader), cid));
    }

    @PatchMapping("/{cid}/title")
    public ApiResponse<Conversation> rename(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable String cid,
            @RequestBody Title r) {
        return ApiResponse.ok(service.rename(UUID.fromString(userIdHeader), cid, r.title()));
    }

    @PatchMapping("/{cid}/pin")
    public ApiResponse<Conversation> pin(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable String cid,
            @RequestBody Pin r) {
        return ApiResponse.ok(service.pin(UUID.fromString(userIdHeader), cid, r.pinned()));
    }

    @DeleteMapping("/{cid}")
    public void delete(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable String cid) {
        service.delete(UUID.fromString(userIdHeader), cid);
    }

    @PostMapping("/{cid}/messages")
    public ApiResponse<Message> addMessage(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable String cid,
            @RequestBody MessageRequest r) {
        Message response = service.addMessage(UUID.fromString(userIdHeader), cid, r.content(), r.imageUrl());
        return ApiResponse.ok(response);
    }

    @PostMapping("/{cid}/messages/{mid}/share")
    public ApiResponse<Map<String, String>> shareAnswer(
            @PathVariable String cid,
            @PathVariable String mid) throws Exception {
        Conversation conv = service.get(null, cid);
        System.out.println("DEBUG SHARE: Sharing mid=" + mid + ", conv ID=" + cid + ", conv messages size=" + conv.getMessages().size());
        for (Message m : conv.getMessages()) {
            System.out.println("  - Msg ID: " + m.getId() + ", Role: " + m.getRole());
        }
        Message assistantMsg = null;
        Message userMsg = null;
        for (int i = 0; i < conv.getMessages().size(); i++) {
            Message m = conv.getMessages().get(i);
            if (m.getId().equals(mid)) {
                assistantMsg = m;
                if (i > 0) {
                    userMsg = conv.getMessages().get(i - 1);
                }
                break;
            }
        }
        
        if (assistantMsg == null) {
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Message not found");
        }
        
        String token = UUID.randomUUID().toString();
        SharedAnswer sa = new SharedAnswer();
        sa.setId(token);
        sa.setQuestion(userMsg != null ? userMsg.getContent() : "Policy Query");
        sa.setAnswer(assistantMsg.getContent());
        
        List<Map<String, Object>> citationsList = new ArrayList<>();
        if (assistantMsg.getCitations() != null) {
            for (com.policypilot.entity.Citation c : assistantMsg.getCitations()) {
                Map<String, Object> map = new HashMap<>();
                map.put("documentId", c.getDocumentId());
                map.put("title", c.getDocumentTitle());
                map.put("page", c.getPage());
                map.put("totalPages", c.getTotalPages());
                map.put("sectionHeading", c.getSectionHeading() != null ? c.getSectionHeading() : "");
                map.put("clauseNumber", c.getClauseNumber() != null ? c.getClauseNumber() : "");
                citationsList.add(map);
            }
        }
        sa.setCitationsJson(json.writeValueAsString(citationsList));
        sa.setCreatedAt(java.time.Instant.now());
        
        sharedAnswers.save(sa);
        return ApiResponse.ok(Map.of("token", token));
    }

    @GetMapping("/shared/{token}")
    public ApiResponse<SharedAnswer> getSharedAnswer(@PathVariable String token) {
        SharedAnswer sa = sharedAnswers.findById(token)
            .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Shared answer not found"));
        return ApiResponse.ok(sa);
    }

    @GetMapping("/shared/{token}/export")
    public ResponseEntity<byte[]> exportSharedAnswerPdf(@PathVariable String token) throws Exception {
        SharedAnswer sa = sharedAnswers.findById(token)
            .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Shared answer not found"));
            
        List<CitationDto> citations = new ArrayList<>();
        if (sa.getCitationsJson() != null && !sa.getCitationsJson().isBlank()) {
            List<?> rawList = json.readValue(sa.getCitationsJson(), List.class);
            for (Object item : rawList) {
                if (item instanceof Map) {
                    Map<?, ?> m = (Map<?, ?>) item;
                    citations.add(new CitationDto(
                        (String) m.get("documentId"),
                        (String) m.get("title"),
                        (Integer) m.get("page"),
                        (Integer) m.get("totalPages"),
                        (String) m.get("sectionHeading"),
                        (String) m.get("clauseNumber")
                    ));
                }
            }
        }
        
        byte[] pdfBytes = exportAnswerAsPdf(sa.getQuestion(), sa.getAnswer(), citations);
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"policypilot-answer-" + token.substring(0, 8) + ".pdf\"")
            .contentType(MediaType.APPLICATION_PDF)
            .body(pdfBytes);
    }

    private byte[] exportAnswerAsPdf(String question, String answer, List<CitationDto> citations) throws Exception {
        try (org.apache.pdfbox.pdmodel.PDDocument doc = new org.apache.pdfbox.pdmodel.PDDocument()) {
            org.apache.pdfbox.pdmodel.PDPage page = new org.apache.pdfbox.pdmodel.PDPage(org.apache.pdfbox.pdmodel.common.PDRectangle.A4);
            doc.addPage(page);
            
            org.apache.pdfbox.pdmodel.font.PDFont fontBold = new org.apache.pdfbox.pdmodel.font.PDType1Font(org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName.HELVETICA_BOLD);
            org.apache.pdfbox.pdmodel.font.PDFont fontRegular = new org.apache.pdfbox.pdmodel.font.PDType1Font(org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName.HELVETICA);
            org.apache.pdfbox.pdmodel.font.PDFont fontOblique = new org.apache.pdfbox.pdmodel.font.PDType1Font(org.apache.pdfbox.pdmodel.font.Standard14Fonts.FontName.HELVETICA_OBLIQUE);

            try (org.apache.pdfbox.pdmodel.PDPageContentStream contentStream = new org.apache.pdfbox.pdmodel.PDPageContentStream(doc, page)) {
                contentStream.beginText();
                contentStream.setFont(fontBold, 18);
                contentStream.newLineAtOffset(50, 750);
                contentStream.showText("PolicyPilot QA Report");
                contentStream.endText();
                
                contentStream.beginText();
                contentStream.setFont(fontBold, 12);
                contentStream.newLineAtOffset(50, 700);
                contentStream.showText("Question:");
                contentStream.endText();
                
                contentStream.beginText();
                contentStream.setFont(fontRegular, 10);
                contentStream.newLineAtOffset(50, 680);
                String cleanQ = question.replaceAll("\\r?\\n", " ").trim();
                if (cleanQ.length() > 80) cleanQ = cleanQ.substring(0, 77) + "...";
                contentStream.showText(cleanQ);
                contentStream.endText();

                contentStream.beginText();
                contentStream.setFont(fontBold, 12);
                contentStream.newLineAtOffset(50, 640);
                contentStream.showText("Answer Grounded Context:");
                contentStream.endText();
                
                int yOffset = 620;
                String[] answerLines = answer.split("\\n");
                for (String line : answerLines) {
                    List<String> wrapped = wrapText(line, 80);
                    for (String wLine : wrapped) {
                        if (yOffset < 50) break;
                        contentStream.beginText();
                        contentStream.setFont(fontRegular, 10);
                        contentStream.newLineAtOffset(50, yOffset);
                        contentStream.showText(wLine);
                        contentStream.endText();
                        yOffset -= 15;
                    }
                }
                
                if (citations != null && !citations.isEmpty()) {
                    yOffset -= 20;
                    if (yOffset > 50) {
                        contentStream.beginText();
                        contentStream.setFont(fontBold, 12);
                        contentStream.newLineAtOffset(50, yOffset);
                        contentStream.showText("Sources / Citations:");
                        contentStream.endText();
                        yOffset -= 20;
                        
                        for (CitationDto cit : citations) {
                            if (yOffset < 50) break;
                            contentStream.beginText();
                            contentStream.setFont(fontOblique, 9);
                            contentStream.newLineAtOffset(50, yOffset);
                            String detail = "- " + cit.title() + " (Page " + cit.page() + ")";
                            if ((cit.sectionHeading() != null && !cit.sectionHeading().isBlank()) || 
                                (cit.clauseNumber() != null && !cit.clauseNumber().isBlank())) {
                                String sec = cit.sectionHeading() != null ? cit.sectionHeading().trim() : "";
                                String cls = cit.clauseNumber() != null ? "Clause " + cit.clauseNumber().trim() : "";
                                detail += " [" + sec + (sec.length() > 0 && cls.length() > 0 ? ", " : "") + cls + "]";
                            }
                            contentStream.showText(detail);
                            contentStream.endText();
                            yOffset -= 15;
                        }
                    }
                }
            }
            
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            doc.save(out);
            return out.toByteArray();
        }
    }

    private List<String> wrapText(String text, int limit) {
        List<String> list = new ArrayList<>();
        String clean = text.replaceAll("[\\r\\n]+", " ").trim();
        while (clean.length() > limit) {
            int spaceIdx = clean.lastIndexOf(' ', limit);
            if (spaceIdx == -1) spaceIdx = limit;
            list.add(clean.substring(0, spaceIdx));
            clean = clean.substring(spaceIdx).trim();
        }
        if (!clean.isEmpty()) {
            list.add(clean);
        }
        return list;
    }
}
