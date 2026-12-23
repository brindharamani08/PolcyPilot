package com.policypilot.repository;

import com.policypilot.entity.DocumentPage;
import com.policypilot.entity.DocumentRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Collection;
import java.util.List;

public interface DocumentPageRepository extends JpaRepository<DocumentPage, Long> {
    List<DocumentPage> findByDocumentIn(Collection<DocumentRecord> documents);
    List<DocumentPage> findByDocumentId(String documentId);
    
    @Query("SELECT p FROM DocumentPage p JOIN p.document d WHERE d.status = 'ACTIVE' AND LOWER(p.content) LIKE LOWER(CONCAT('%', :term, '%'))")
    List<DocumentPage> searchActivePagesByTerm(@Param("term") String term);
}
