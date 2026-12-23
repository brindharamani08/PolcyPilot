package com.policypilot.exception;

import org.springframework.http.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import java.time.Instant;
import java.util.*;

@RestControllerAdvice
public class GlobalExceptionHandler {
    
    record ErrorBody(Instant timestamp, int status, String error, String message, Map<String, String> validationErrors) {}

    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<ErrorBody> notFound(Exception e) {
        return body(HttpStatus.NOT_FOUND, e.getMessage(), Map.of());
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<ErrorBody> conflict(Exception e) {
        return body(HttpStatus.CONFLICT, e.getMessage(), Map.of());
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErrorBody> denied(Exception e) {
        return body(HttpStatus.FORBIDDEN, "Access denied", Map.of());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorBody> invalid(MethodArgumentNotValidException e) {
        Map<String, String> fields = new LinkedHashMap<>();
        e.getBindingResult().getFieldErrors().forEach(x -> fields.putIfAbsent(x.getField(), x.getDefaultMessage()));
        return body(HttpStatus.BAD_REQUEST, "Validation failed", fields);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErrorBody> badRequest(IllegalArgumentException e) {
        return body(HttpStatus.BAD_REQUEST, e.getMessage(), Map.of());
    }

    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public ResponseEntity<ErrorBody> responseStatus(org.springframework.web.server.ResponseStatusException e) {
        HttpStatus s = HttpStatus.resolve(e.getStatusCode().value());
        if (s == null) s = HttpStatus.INTERNAL_SERVER_ERROR;
        return body(s, e.getReason() != null ? e.getReason() : e.getMessage(), Map.of());
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorBody> fallback(Exception e) {
        e.printStackTrace();
        return body(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected server error: " + e.getMessage(), Map.of());
    }

    private ResponseEntity<ErrorBody> body(HttpStatus s, String m, Map<String, String> f) {
        return ResponseEntity.status(s).body(new ErrorBody(Instant.now(), s.value(), s.getReasonPhrase(), m, f));
    }
}
