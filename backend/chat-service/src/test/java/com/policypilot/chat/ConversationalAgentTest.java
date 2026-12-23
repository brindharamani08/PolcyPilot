package com.policypilot.chat;

import com.policypilot.entity.*;
import com.policypilot.service.impl.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

public class ConversationalAgentTest {

    private GeminiAiServiceImpl aiService;

    @BeforeEach
    public void setUp() {
        aiService = new GeminiAiServiceImpl(null, null, null, null, null);
    }

    @Test
    public void testGeneralIntentClassificationFallback() {
        // Test that general greetings bypass RAG and return conversational responses
        Message welcome = aiService.generateResponse("hello", new ArrayList<>(), null);
        assertNotNull(welcome);
        assertEquals("assistant", welcome.getRole());
        assertTrue(welcome.getContent().toLowerCase().contains("hello") || welcome.getContent().toLowerCase().contains("policypilot"));
    }

    @Test
    public void testScopedDocumentTitleExtraction() {
        List<Message> history = new ArrayList<>();
        Message first = new Message();
        first.setRole("assistant");
        first.setContent("Ask me anything about \"0594822 Guideline-EPOCH-XII-Plan\". I'll answer only from this document.");
        history.add(first);

        try {
            java.lang.reflect.Method method = GeminiAiServiceImpl.class.getDeclaredMethod("extractScopedDocumentTitle", List.class);
            method.setAccessible(true);
            String title = (String) method.invoke(aiService, history);
            assertEquals("0594822 Guideline-EPOCH-XII-Plan", title);
        } catch (Exception e) {
            fail(e);
        }
    }

    @Test
    public void testMemoryCompaction() {
        List<Message> history = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            Message m = new Message();
            m.setRole(i % 2 == 0 ? "user" : "assistant");
            m.setContent("Message " + i);
            history.add(m);
        }

        try {
            java.lang.reflect.Method method = GeminiAiServiceImpl.class.getDeclaredMethod("getCompactedHistory", List.class);
            method.setAccessible(true);
            @SuppressWarnings("unchecked")
            List<Message> compacted = (List<Message>) method.invoke(aiService, history);
            
            // Should be smaller than 12
            assertTrue(compacted.size() < 12);
            // The last messages should remain verbatim
            assertEquals("Message 11", compacted.get(compacted.size() - 1).getContent());
        } catch (Exception e) {
            fail(e);
        }
    }

    @Test
    public void testArbitraryGeneralQuestionsBypassRag() {
        String[] unseenGeneralQuestions = {
            "Who invented the telephone?",
            "Explain photosynthesis.",
            "What is blockchain?",
            "Tell me a joke.",
            "What is 10 + 20?",
            "How does Java work?",
            "What is the capital of France?"
        };

        for (String q : unseenGeneralQuestions) {
            Message reply = aiService.generateResponse(q, new ArrayList<>(), null);
            assertNotNull(reply);
            assertEquals("assistant", reply.getRole());
            
            // Should contain the safe fallback message or direct rule answer, NOT random RAG documents
            String content = reply.getContent();
            assertTrue(
                content.contains("Paris") || 
                content.contains("I can help with general questions when my AI provider is available"),
                "Failed for question: " + q + "; Response content: " + content
            );
        }
    }

    @Test
    public void testPolicyQuestionsEnterRag() {
        String[] policyQuestions = {
            "According to this document, who is responsible?",
            "What does section 2 say?",
            "What are the eligibility requirements?",
            "What penalty is mentioned?"
        };

        // When RAG is matched but DB repositories are null, it should trigger the RAG safe validation and print "No matching pages found..." and return the standard fallback string
        for (String q : policyQuestions) {
            Message reply = aiService.generateResponse(q, new ArrayList<>(), null);
            assertNotNull(reply);
            assertEquals("assistant", reply.getRole());
            assertEquals("I couldn't find a relevant answer to your question in the available policy documents. I won't make assumptions or provide an unsupported answer. We'll notify you once the relevant information has been found.", reply.getContent());
        }
    }

    @Test
    public void testMultiTurnFollowUpContext() {
        List<Message> history = new ArrayList<>();
        
        Message m1 = new Message();
        m1.setRole("user");
        m1.setContent("What does this policy say about research?");
        history.add(m1);
        
        Message m2 = new Message();
        m2.setRole("assistant");
        m2.setContent("It says research must be approved.");
        history.add(m2);

        // Under local fallback, "Who is responsible for it?" contains the policy keyword "responsible".
        Message reply = aiService.generateResponse("Who is responsible for it?", history, null);
        assertNotNull(reply);
        assertEquals("assistant", reply.getRole());
        assertEquals("I couldn't find a relevant answer to your question in the available policy documents. I won't make assumptions or provide an unsupported answer. We'll notify you once the relevant information has been found.", reply.getContent());
    }
}
