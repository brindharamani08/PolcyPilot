package com.policypilot.dto;

import java.util.List;

public record MetadataUpdateRequest(
    String title,
    String description,
    String regulator,
    String category,
    String subcategory,
    Integer publicationYear,
    String documentType,
    List<String> keywords,
    String sourceUrl,
    String officialSource,
    String effectiveDate,
    String version,
    String status
) {}
