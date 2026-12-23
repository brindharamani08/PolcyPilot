package com.policypilot.repository;

import com.policypilot.entity.Bookmark;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface BookmarkRepository extends JpaRepository<Bookmark, String> {
    List<Bookmark> findByUserId(UUID userId);
    Optional<Bookmark> findByUserIdAndDocumentId(UUID userId, String documentId);
    void deleteByUserIdAndDocumentId(UUID userId, String documentId);
}
