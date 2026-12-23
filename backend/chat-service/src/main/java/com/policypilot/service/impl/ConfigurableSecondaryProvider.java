package com.policypilot.service.impl;

import com.policypilot.entity.Message;
import com.policypilot.service.AIProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import java.time.Instant;
import java.util.*;

@Service
public class ConfigurableSecondaryProvider implements AIProvider {

    @Value("${app.secondary-ai.enabled:false}")
    private boolean enabled;

    @Value("${app.secondary-ai.base-url:}")
    private String baseUrl;

    @Value("${app.secondary-ai.api-key:}")
    private String apiKey;

    @Value("${app.secondary-ai.model:}")
    private String model;

    private RestTemplate restTemplate;

    public ConfigurableSecondaryProvider() {
        org.springframework.http.client.SimpleClientHttpRequestFactory factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(8000);
        factory.setReadTimeout(20000);
        this.restTemplate = new RestTemplate(factory);
    }

    @Override
    public boolean isAvailable() {
        return enabled && baseUrl != null && !baseUrl.trim().isEmpty();
    }

    @Override
    public String getProviderName() {
        return "Secondary LLM (" + (model != null && !model.isBlank() ? model : "generic") + ")";
    }

    @Override
    public Message generateResponse(String userQuestion, List<Message> history, String imageUrl, String contextText) throws Exception {
        if (!isAvailable()) {
            throw new IllegalStateException("Secondary AI Provider is not configured or disabled");
        }

        // Standard OpenAI Chat Completion endpoint
        String endpoint = baseUrl.trim();
        if (!endpoint.endsWith("/chat/completions") && !endpoint.endsWith("/chat/completions/")) {
            endpoint = endpoint.replaceAll("/+$", "") + "/v1/chat/completions";
        }

        // Build system prompt
        String systemInstruction = "You are PolicyPilot, an advanced AI compliance assistant for educational policies and regulations.\n" +
                "Your answers MUST be strictly grounded in the provided policy document excerpts.\n" +
                "Identify the language, script, and style of the user's question (e.g. Hindi, Tamil, Hinglish, Tanglish, etc.), and generate your response in that exact same language, script, and style. If the query is in Romanized Hinglish/Tanglish, reply in Romanized Hinglish/Tanglish naturally.\n" +
                "If the excerpts do not contain enough information to answer the question, or if no excerpts are provided, reply with exactly:\n" +
                "\"I couldn't find sufficient information in the available PolicyPilot documents to answer this question accurately.\"\n" +
                "Do not fabricate information, dates, rules, or citations.\n" +
                "At the very end of your response, you MUST append a structured citations JSON block specifying exactly which sections, clauses, and pages you used to construct your response, in this format:\n" +
                "[CITATIONS_START]\n" +
                "[\n" +
                "  {\n" +
                "    \"documentTitle\": \"Exact title of the policy document used\",\n" +
                "    \"page\": 3,\n" +
                "    \"section\": \"Section 6\",\n" +
                "    \"clause\": \"6.1\",\n" +
                "    \"excerpt\": \"Short sentence/phrase matching the evidence\"\n" +
                "  }\n" +
                "]\n" +
                "[CITATIONS_END]\n" +
                "Only include a section or clause field if it is explicitly mentioned in the excerpt text. If not mentioned, omit those fields or set them to null. Do not fabricate section names, clause numbers, or page numbers.\n\n" +
                "Relevant policy excerpts for this question:\n" + contextText;

        // Build messages payload
        List<Map<String, String>> messages = new ArrayList<>();
        
        // System message
        messages.add(Map.of("role", "system", "content", systemInstruction));

        // Add history (up to last 6 messages)
        int startIdx = Math.max(0, history.size() - 6);
        for (int i = startIdx; i < history.size(); i++) {
            Message hMsg = history.get(i);
            messages.add(Map.of(
                "role", "user".equals(hMsg.getRole()) ? "user" : "assistant",
                "content", hMsg.getContent()
            ));
        }

        // Add current question
        messages.add(Map.of("role", "user", "content", userQuestion));

        // Build request body
        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("model", model != null && !model.trim().isEmpty() ? model.trim() : "gpt-3.5-turbo");
        requestBody.put("messages", messages);
        requestBody.put("temperature", 0.2);

        // Headers
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (apiKey != null && !apiKey.trim().isEmpty()) {
            headers.setBearerAuth(apiKey.trim());
        }

        HttpEntity<Map<String, Object>> requestEntity = new HttpEntity<>(requestBody, headers);

        int maxRetries = 2;
        int attempt = 0;
        Exception lastException = null;
        
        while (attempt <= maxRetries) {
            try {
                ResponseEntity<Map> responseEntity = restTemplate.postForEntity(endpoint, requestEntity, Map.class);
                Map<?, ?> response = responseEntity.getBody();
                if (response != null && response.containsKey("choices")) {
                    List<?> choices = (List<?>) response.get("choices");
                    if (!choices.isEmpty()) {
                        Map<?, ?> choice = (Map<?, ?>) choices.get(0);
                        Map<?, ?> messageMap = (Map<?, ?>) choice.get("message");
                        String responseText = (String) messageMap.get("content");
                        
                        Message reply = new Message();
                        reply.setRole("assistant");
                        reply.setContent(responseText);
                        reply.setCreatedAt(Instant.now());
                        return reply;
                    }
                }
                throw new IllegalStateException("Empty or invalid response from Secondary LLM endpoint");
            } catch (Exception e) {
                lastException = e;
                attempt++;
                if (attempt <= maxRetries) {
                    long backoffMs = (long) (Math.pow(2, attempt) * 500);
                    System.out.println("ConfigurableSecondaryProvider: attempt " + attempt + " failed. Retrying in " + backoffMs + " ms. Error: " + e.getMessage());
                    Thread.sleep(backoffMs);
                }
            }
        }
        if (lastException != null) {
            throw lastException;
        }
        throw new IllegalStateException("Empty or invalid response from Secondary LLM endpoint");
    }

    public void configure(String endpoint, String key, String model, int timeoutMs) {
        if (endpoint != null && !endpoint.isBlank()) {
            this.baseUrl = endpoint;
        }
        if (key != null && !key.isBlank()) {
            this.apiKey = key;
        }
        if (model != null && !model.isBlank()) {
            this.model = model;
        }
        org.springframework.http.client.SimpleClientHttpRequestFactory factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(timeoutMs);
        this.restTemplate = new RestTemplate(factory);
    }
}
