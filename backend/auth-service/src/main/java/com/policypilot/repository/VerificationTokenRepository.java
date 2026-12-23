package com.policypilot.repository;

import com.policypilot.entity.User;
import com.policypilot.entity.VerificationToken;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface VerificationTokenRepository extends JpaRepository<VerificationToken, UUID> {
    Optional<VerificationToken> findByTokenHashAndTypeAndConsumedAtIsNull(String hash, String type);
    Optional<VerificationToken> findFirstByUserAndTypeAndConsumedAtIsNullOrderByCreatedAtDesc(User user, String type);
}
