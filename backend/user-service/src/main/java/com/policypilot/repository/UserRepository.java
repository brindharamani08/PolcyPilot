package com.policypilot.repository;

import com.policypilot.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    Page<User> findByDisplayNameContainingIgnoreCaseOrEmailContainingIgnoreCase(String displayName, String email, Pageable pageable);

    @Modifying
    @Transactional
    @Query(value = "DELETE FROM feedback WHERE user_id = :userId", nativeQuery = true)
    void deleteFeedbackByUserId(@Param("userId") UUID userId);

    @Modifying
    @Transactional
    @Query(value = "DELETE FROM citations WHERE message_id IN (SELECT id FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE user_id = :userId))", nativeQuery = true)
    void deleteCitationsByUserId(@Param("userId") UUID userId);

    @Modifying
    @Transactional
    @Query(value = "DELETE FROM messages WHERE conversation_id IN (SELECT id FROM conversations WHERE user_id = :userId)", nativeQuery = true)
    void deleteMessagesByUserId(@Param("userId") UUID userId);

    @Modifying
    @Transactional
    @Query(value = "DELETE FROM conversations WHERE user_id = :userId", nativeQuery = true)
    void deleteConversationsByUserId(@Param("userId") UUID userId);
}
