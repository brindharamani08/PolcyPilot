package com.policypilot.dto;

import lombok.*;
import java.time.Instant;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ScraperProgress {
    private String sourceId;
    private String sourceName;
    private String status;
    private int discovered;
    private int downloaded;
    private int processed;
    private int duplicates;
    private int failed;
    private int skipped;
    private double percentage;
    private String currentDocument;
    private String currentUrl;
    private int retryCount;
    private int httpStatus;
    private Instant startTime;
    private Instant endTime;
    private String errorMessage;
}
