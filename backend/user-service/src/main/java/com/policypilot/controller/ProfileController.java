package com.policypilot.controller;

import com.policypilot.dto.*;
import com.policypilot.entity.UserSettings;
import com.policypilot.service.UserService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/profile")
public class ProfileController {
    
    private final UserService service;
    private final com.policypilot.repository.FeedbackRepository feedbackRepository;
    private final com.policypilot.repository.UserRepository userRepository;

    public ProfileController(
            UserService service,
            com.policypilot.repository.FeedbackRepository feedbackRepository,
            com.policypilot.repository.UserRepository userRepository) {
        this.service = service;
        this.feedbackRepository = feedbackRepository;
        this.userRepository = userRepository;
    }

    public static class FeedbackRequest {
        public int rating;
        public String category;
        public String message;
    }

    @PostMapping("/feedback")
    public ApiResponse<Void> submitFeedback(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestBody FeedbackRequest r) {
        com.policypilot.entity.User u = userRepository.findById(UUID.fromString(userIdHeader))
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "User not found"));
        
        com.policypilot.entity.Feedback fb = new com.policypilot.entity.Feedback();
        fb.setUser(u);
        fb.setRating(r.rating);
        fb.setCategory(r.category != null ? r.category : "General");
        fb.setMessage(r.message);
        feedbackRepository.save(fb);
        return ApiResponse.ok(null);
    }

    @GetMapping
    public ApiResponse<AuthDtos.UserView> me(@RequestHeader("X-User-Id") String userIdHeader) {
        return ApiResponse.ok(service.me(UUID.fromString(userIdHeader)));
    }

    @PutMapping
    public ApiResponse<AuthDtos.UserView> update(
            @RequestHeader("X-User-Id") String userIdHeader,
            @Valid @RequestBody ProfileDtos.Update r) {
        return ApiResponse.ok(service.update(UUID.fromString(userIdHeader), r));
    }

    @PutMapping("/password")
    public ApiResponse<Void> password(
            @RequestHeader("X-User-Id") String userIdHeader,
            @Valid @RequestBody ProfileDtos.Password r) {
        service.password(UUID.fromString(userIdHeader), r);
        return ApiResponse.ok(null);
    }

    @GetMapping("/settings")
    public ApiResponse<UserSettings> settings(@RequestHeader("X-User-Id") String userIdHeader) {
        return ApiResponse.ok(service.settings(UUID.fromString(userIdHeader)));
    }

    @PutMapping("/settings")
    public ApiResponse<UserSettings> settings(
            @RequestHeader("X-User-Id") String userIdHeader,
            @Valid @RequestBody ProfileDtos.Settings r) {
        return ApiResponse.ok(service.settings(UUID.fromString(userIdHeader), r));
    }

    @PostMapping("/avatar")
    public ApiResponse<AuthDtos.UserView> uploadAvatar(
            @RequestHeader("X-User-Id") String userIdHeader,
            @RequestParam("file") org.springframework.web.multipart.MultipartFile file) {
        return ApiResponse.ok(service.uploadAvatar(UUID.fromString(userIdHeader), file));
    }

    @GetMapping("/avatar/{filename}")
    public org.springframework.http.ResponseEntity<org.springframework.core.io.Resource> getAvatar(@PathVariable String filename) {
        org.springframework.core.io.Resource r = service.getAvatar(filename);
        String contentType = "image/jpeg";
        if (filename.endsWith(".png")) {
            contentType = "image/png";
        } else if (filename.endsWith(".gif")) {
            contentType = "image/gif";
        }
        return org.springframework.http.ResponseEntity.ok()
                .contentType(org.springframework.http.MediaType.parseMediaType(contentType))
                .body(r);
    }
}
