package com.policypilot.service.impl;

import com.policypilot.entity.Conversation;
import com.policypilot.entity.Message;
import com.policypilot.exception.NotFoundException;
import com.policypilot.repository.ConversationRepository;
import com.policypilot.service.AiService;
import com.policypilot.service.ConversationService;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class ConversationServiceImpl implements ConversationService {

    private final ConversationRepository repo;
    private final AiService aiService;

    public ConversationServiceImpl(ConversationRepository repo, AiService aiService) {
        this.repo = repo;
        this.aiService = aiService;
    }

    @Override
    public Page<Conversation> list(UUID u, Pageable p) {
        return repo.findByUserIdOrderByUpdatedAtDesc(u, p);
    }

    @Override
    public Conversation create(UUID u, String title) {
        Conversation c = new Conversation();
        c.setUserId(u);
        c.setTitle(title == null || title.isBlank() ? "New chat" : title.trim());
        c.setCreatedAt(Instant.now());
        c.setUpdatedAt(Instant.now());
        return repo.save(c);
    }

    @Override
    public Conversation get(UUID u, String id) {
        Conversation c = repo.findById(id)
                .orElseThrow(() -> new NotFoundException("Conversation not found"));
        if (u != null && !c.getUserId().equals(u)) {
            throw new NotFoundException("Conversation not found");
        }
        return c;
    }

    @Override
    public Conversation rename(UUID u, String id, String title) {
        Conversation c = get(u, id);
        c.setTitle(title.trim());
        c.setUpdatedAt(Instant.now());
        return repo.save(c);
    }

    @Override
    public Conversation pin(UUID u, String id, boolean pinned) {
        Conversation c = get(u, id);
        c.setPinned(pinned);
        c.setUpdatedAt(Instant.now());
        return repo.save(c);
    }

    @Override
    public void delete(UUID u, String id) {
        repo.delete(get(u, id));
    }

    @Override
    public Message addMessage(UUID u, String conversationId, String content, String imageUrl) {
        Conversation c = get(u, conversationId);
        
        // 1. Create and save the user message
        Message userMsg = new Message();
        userMsg.setId("m-" + System.currentTimeMillis() + "-" + java.util.UUID.randomUUID().toString().substring(0, 8));
        userMsg.setConversation(c);
        userMsg.setRole("user");
        userMsg.setContent(content.trim());
        userMsg.setImageUrl(imageUrl);
        userMsg.setCreatedAt(Instant.now());
        
        // Load history before adding the new message
        List<Message> history = new java.util.ArrayList<>(c.getMessages());
        
        // Add user message to conversation list
        c.getMessages().add(userMsg);
        c.setUpdatedAt(Instant.now());

        // Auto-generate title if it's the first message
        if ("New chat".equals(c.getTitle()) || history.isEmpty()) {
            String title = content.trim();
            if (title.length() > 40) {
                title = title.substring(0, 37) + "...";
            }
            c.setTitle(title);
        }
        
        // Save conversation and flush so user message is in database
        c = repo.saveAndFlush(c);
        
        // 2. Call Gemini AI or fallback grounded engine
        Message aiMsg;
        try {
            aiMsg = aiService.generateResponse(content.trim(), history, imageUrl);
            if (aiMsg == null) {
                throw new IllegalStateException("AI service returned null message");
            }
        } catch (Exception e) {
            System.err.println("AI generation failed or timed out: " + e.getMessage());
            aiMsg = new Message();
            aiMsg.setRole("assistant");
            aiMsg.setContent("I can help with general questions when my AI provider is available. For policy questions, I can answer from the documents available in PolicyPilot.");
        }
        
        aiMsg.setId("m-" + System.currentTimeMillis() + "-" + java.util.UUID.randomUUID().toString().substring(0, 8));
        aiMsg.setConversation(c);
        aiMsg.setCreatedAt(Instant.now());
        
        // Map citations to the message
        final Message finalAiMsg = aiMsg;
        if (finalAiMsg.getCitations() != null) {
            finalAiMsg.getCitations().forEach(cit -> cit.setMessage(finalAiMsg));
        }

        // Add assistant message to list and update parent timestamp
        c.getMessages().add(aiMsg);
        c.setUpdatedAt(Instant.now());

        repo.save(c); // Cascade will persist messages and citations
        
        return aiMsg;
    }
}
