package com.policypilot.service;

import com.policypilot.entity.Conversation;
import com.policypilot.entity.Message;
import org.springframework.data.domain.*;
import java.util.UUID;

public interface ConversationService {
    Page<Conversation> list(UUID userId, Pageable pageable);
    Conversation create(UUID userId, String title);
    Conversation get(UUID userId, String id);
    Conversation rename(UUID userId, String id, String title);
    Conversation pin(UUID userId, String id, boolean pinned);
    void delete(UUID userId, String id);
    Message addMessage(UUID userId, String id, String content, String imageUrl);
}
