package com.policypilot.controller;

import com.policypilot.entity.Bookmark;
import com.policypilot.entity.DocumentRecord;
import com.policypilot.dto.ApiResponse;
import com.policypilot.repository.BookmarkRepository;
import com.policypilot.repository.DocumentRecordRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/documents/bookmarks")
@Transactional
public class BookmarkController {

    private final BookmarkRepository bookmarkRepository;
    private final DocumentRecordRepository documentRepository;

    public BookmarkController(BookmarkRepository bookmarkRepository, DocumentRecordRepository documentRepository) {
        this.bookmarkRepository = bookmarkRepository;
        this.documentRepository = documentRepository;
    }

    @PostMapping("/{docId}")
    public ApiResponse<Bookmark> addBookmark(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable String docId) {
        UUID userId = UUID.fromString(userIdHeader);
        if (!documentRepository.existsById(docId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found");
        }
        
        if (bookmarkRepository.findByUserIdAndDocumentId(userId, docId).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Bookmark already exists");
        }

        Bookmark b = new Bookmark();
        b.setUserId(userId);
        b.setDocumentId(docId);
        Bookmark saved = bookmarkRepository.save(b);
        return ApiResponse.ok(saved);
    }

    @DeleteMapping("/{docId}")
    public ApiResponse<Void> deleteBookmark(
            @RequestHeader("X-User-Id") String userIdHeader,
            @PathVariable String docId) {
        UUID userId = UUID.fromString(userIdHeader);
        bookmarkRepository.deleteByUserIdAndDocumentId(userId, docId);
        return ApiResponse.ok(null);
    }

    @GetMapping
    public ApiResponse<List<DocumentRecord>> getBookmarks(
            @RequestHeader("X-User-Id") String userIdHeader) {
        UUID userId = UUID.fromString(userIdHeader);
        List<Bookmark> list = bookmarkRepository.findByUserId(userId);
        List<String> docIds = list.stream().map(Bookmark::getDocumentId).collect(Collectors.toList());
        if (docIds.isEmpty()) {
            return ApiResponse.ok(List.of());
        }
        List<DocumentRecord> docs = documentRepository.findAllById(docIds);
        return ApiResponse.ok(docs);
    }
}
