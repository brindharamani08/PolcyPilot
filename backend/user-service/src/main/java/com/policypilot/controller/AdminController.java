package com.policypilot.controller;

import com.policypilot.dto.ApiResponse;
import com.policypilot.dto.AuthDtos;
import com.policypilot.service.UserService;
import org.springframework.data.domain.*;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@RestController
@RequestMapping("/admin")
public class AdminController {

    private final UserService users;
    private final JdbcTemplate jdbc;

    public AdminController(UserService users, JdbcTemplate jdbc) {
        this.users = users;
        this.jdbc = jdbc;
    }

    @GetMapping("/users")
    public ApiResponse<Page<AuthDtos.UserView>> users(
            @RequestHeader("X-User-Roles") String rolesHeader,
            @RequestParam(defaultValue = "") String q,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable p) {
        
        verifyAdmin(rolesHeader);
        return ApiResponse.ok(users.users(p, q));
    }

    @DeleteMapping("/users/{id}")
    public ApiResponse<Void> disable(
            @RequestHeader("X-User-Roles") String rolesHeader,
            @PathVariable UUID id) {
        
        verifyAdmin(rolesHeader);
        users.delete(id);
        return ApiResponse.ok(null);
    }

    @GetMapping("/dashboard")
    public ApiResponse<Object> dashboard(@RequestHeader("X-User-Roles") String rolesHeader) {
        verifyAdmin(rolesHeader);
        
        try {
            Long totalQuestions = jdbc.queryForObject("SELECT COUNT(*) FROM messages WHERE role = 'user'", Long.class);
            Long activeUsers = jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE enabled = true", Long.class);
            Long documentsIndexed = jdbc.queryForObject("SELECT COUNT(*) FROM documents WHERE status = 'ACTIVE'", Long.class);
            
            // Unanswered: conversations where the last message is from user (not assistant)
            Long unansweredAlerts = jdbc.queryForObject(
                "SELECT COUNT(DISTINCT c.id) FROM conversations c " +
                "WHERE (SELECT m.role FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) = 'user'", Long.class);

            List<Map<String, Object>> byRegulator = jdbc.queryForList(
                "SELECT regulator AS name, COUNT(*) AS value FROM documents WHERE status = 'ACTIVE' GROUP BY regulator ORDER BY value DESC");

            List<Map<String, Object>> byCategory = jdbc.queryForList(
                "SELECT category AS name, COUNT(*) AS value FROM documents WHERE status = 'ACTIVE' GROUP BY category ORDER BY value DESC");

            List<Map<String, Object>> trend = new ArrayList<>();
            for (int i = 13; i >= 0; i--) {
                java.time.LocalDate date = java.time.LocalDate.now().minusDays(i);
                String dateStr = date.toString();
                String dayLabel = date.format(java.time.format.DateTimeFormatter.ofPattern("dd MMM"));
                
                Long questions = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM messages WHERE role = 'user' AND DATE(created_at) = ?", Long.class, dateStr);
                
                Long answers = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM messages WHERE role = 'assistant' AND DATE(created_at) = ?", Long.class, dateStr);
                
                trend.add(Map.of(
                    "day", dayLabel,
                    "questions", questions != null ? questions : 0L,
                    "answers", answers != null ? answers : 0L
                ));
            }

            List<Map<String, Object>> ratings = new ArrayList<>();
            for (int r = 1; r <= 5; r++) {
                Long count = jdbc.queryForObject("SELECT COUNT(*) FROM feedback WHERE rating = ?", Long.class, r);
                ratings.add(Map.of(
                    "rating", r + "★",
                    "count", count != null ? count : 0L
                ));
            }

            Map<String, Object> data = new HashMap<>();
            data.put("totalQuestions", totalQuestions != null ? totalQuestions : 0L);
            data.put("activeUsers", activeUsers != null ? activeUsers : 0L);
            data.put("documentsIndexed", documentsIndexed != null ? documentsIndexed : 0L);
            data.put("unansweredAlerts", unansweredAlerts != null ? unansweredAlerts : 0L);
            data.put("byRegulator", byRegulator);
            data.put("byCategory", byCategory);
            data.put("trend", trend);
            data.put("ratings", ratings);
            
            return ApiResponse.ok(data);
        } catch (Exception e) {
            e.printStackTrace();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Database queries failed: " + e.getMessage());
        }
    }

    @GetMapping("/feedback")
    public ApiResponse<List<Map<String, Object>>> feedback(@RequestHeader("X-User-Roles") String rolesHeader) {
        verifyAdmin(rolesHeader);
        try {
            List<Map<String, Object>> list = jdbc.queryForList(
                "SELECT f.id, f.rating, f.message, f.created_at as at, u.display_name as name, u.email " +
                "FROM feedback f JOIN users u ON f.user_id = u.id ORDER BY f.created_at DESC");
            
            List<Map<String, Object>> result = new ArrayList<>();
            for (Map<String, Object> row : list) {
                Map<String, Object> copy = new HashMap<>(row);
                Object idObj = copy.get("id");
                if (idObj instanceof byte[] bytes) {
                    if (bytes.length == 16) {
                        java.nio.ByteBuffer bb = java.nio.ByteBuffer.wrap(bytes);
                        long mostSig = bb.getLong();
                        long leastSig = bb.getLong();
                        copy.put("id", new java.util.UUID(mostSig, leastSig).toString());
                    } else {
                        copy.put("id", new String(bytes));
                    }
                } else if (idObj != null) {
                    copy.put("id", idObj.toString());
                }
                if (copy.get("at") != null) {
                    copy.put("at", copy.get("at").toString());
                }
                result.add(copy);
            }
            return ApiResponse.ok(result);
        } catch (Exception e) {
            e.printStackTrace();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to fetch feedback: " + e.getMessage());
        }
    }

    private void verifyAdmin(String rolesHeader) {
        if (rolesHeader == null || !rolesHeader.contains("ADMIN")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: Admin role required");
        }
    }
}
