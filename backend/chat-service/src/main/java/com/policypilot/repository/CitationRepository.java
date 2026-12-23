package com.policypilot.repository;

import com.policypilot.entity.Citation;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CitationRepository extends JpaRepository<Citation, String> {
}
