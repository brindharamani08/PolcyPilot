package com.policypilot.repository;

import com.policypilot.entity.DiscoveredUrl;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DiscoveredUrlRepository extends JpaRepository<DiscoveredUrl, Long> {
    boolean existsBySourceIdAndUrl(String sourceId, String url);
    Optional<DiscoveredUrl> findBySourceIdAndUrl(String sourceId, String url);
    List<DiscoveredUrl> findBySourceId(String sourceId);
}
