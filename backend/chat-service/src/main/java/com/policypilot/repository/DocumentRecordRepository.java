package com.policypilot.repository;

import com.policypilot.entity.DocumentRecord;
import org.springframework.data.domain.*;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface DocumentRecordRepository extends JpaRepository<DocumentRecord, String> {
    Optional<DocumentRecord> findByChecksum(String checksum);
    java.util.List<DocumentRecord> findByDownloadUrl(String downloadUrl);

    @Query("SELECT d FROM DocumentRecord d WHERE " +
           "(:q IS NULL OR :q = '' OR LOWER(d.title) LIKE LOWER(CONCAT('%', :q, '%')) OR LOWER(d.description) LIKE LOWER(CONCAT('%', :q, '%')) OR EXISTS (SELECT k FROM d.keywords k WHERE LOWER(k) LIKE LOWER(CONCAT('%', :q, '%')))) " +
           "AND (:regulator IS NULL OR :regulator = '' OR d.regulator = :regulator) " +
           "AND (:category IS NULL OR :category = '' OR d.category = :category)")
    Page<DocumentRecord> search(
            @Param("q") String q, 
            @Param("regulator") String regulator, 
            @Param("category") String category, 
            Pageable pageable);

    @Query("SELECT d FROM DocumentRecord d WHERE " +
           "(:q IS NULL OR :q = '' OR LOWER(d.title) LIKE LOWER(CONCAT('%', :q, '%')) OR LOWER(d.description) LIKE LOWER(CONCAT('%', :q, '%')) OR EXISTS (SELECT k FROM d.keywords k WHERE LOWER(k) LIKE LOWER(CONCAT('%', :q, '%')))) " +
           "AND (:regulator IS NULL OR :regulator = '' OR d.regulator = :regulator) " +
           "AND (:category IS NULL OR :category = '' OR d.category = :category) " +
           "AND ((:year IS NULL AND :earlier IS NULL) OR (:earlier = true AND (d.publicationYear < 2020 OR (d.issueDate IS NOT NULL AND YEAR(d.issueDate) < 2020))) OR (:earlier = false AND (d.publicationYear = :year OR (d.issueDate IS NOT NULL AND YEAR(d.issueDate) = :year)))) " +
           "AND (:type IS NULL OR :type = '' OR d.fileType = :type OR LOWER(d.category) LIKE LOWER(CONCAT('%', :type, '%')) OR LOWER(d.title) LIKE LOWER(CONCAT('%', :type, '%')))")
    Page<DocumentRecord> searchFaceted(
            @Param("q") String q, 
            @Param("regulator") String regulator, 
            @Param("category") String category, 
            @Param("year") Integer year,
            @Param("earlier") Boolean earlier,
            @Param("type") String type,
            Pageable pageable);

    long countByStatus(String status);
}
