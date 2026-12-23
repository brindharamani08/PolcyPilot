package com.policypilot.service.impl;

import com.policypilot.entity.Message;
import com.policypilot.service.AIProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import java.time.Instant;
import java.util.*;

@Service
public class GeminiProvider implements AIProvider {

    @Value("${app.gemini.key:}")
    private String geminiApiKey;

    private final RestTemplate restTemplate;

    public GeminiProvider() {
        org.springframework.http.client.SimpleClientHttpRequestFactory factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(8000);
        factory.setReadTimeout(20000);
        this.restTemplate = new RestTemplate(factory);
    }

    @Override
    public boolean isAvailable() {
        return geminiApiKey != null && !geminiApiKey.trim().isEmpty() && !geminiApiKey.equals("your_gemini_key_here");
    }

    @Override
    public String getProviderName() {
        return "Gemini";
    }

    @Override
    public Message generateResponse(String userQuestion, List<Message> history, String imageUrl, String contextText) throws Exception {
        if (!isAvailable()) {
            throw new IllegalStateException("Gemini API key is not configured");
        }

        String url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=" + geminiApiKey.trim();

        // System instruction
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

        Map<String, Object> requestBody = new HashMap<>();
        
        Map<String, Object> systemInstructionMap = new HashMap<>();
        Map<String, Object> systemParts = new HashMap<>();
        systemParts.put("text", systemInstruction);
        systemInstructionMap.put("parts", List.of(systemParts));
        requestBody.put("systemInstruction", systemInstructionMap);

        List<Map<String, Object>> contents = new ArrayList<>();
        
        // Add history (up to last 6 messages)
        int startIdx = Math.max(0, history.size() - 6);
        for (int i = startIdx; i < history.size(); i++) {
            Message hMsg = history.get(i);
            Map<String, Object> contentMap = new HashMap<>();
            contentMap.put("role", "user".equals(hMsg.getRole()) ? "user" : "model");
            
            List<Map<String, Object>> partsList = new ArrayList<>();
            Map<String, Object> textPart = new HashMap<>();
            textPart.put("text", hMsg.getContent());
            partsList.add(textPart);
            
            contentMap.put("parts", partsList);
            contents.add(contentMap);
        }

        // Add current question
        Map<String, Object> currentQuestionMap = new HashMap<>();
        currentQuestionMap.put("role", "user");
        
        List<Map<String, Object>> partsList = new ArrayList<>();
        
        // Support image
        if (imageUrl != null && imageUrl.startsWith("data:")) {
            int commaIdx = imageUrl.indexOf(",");
            if (commaIdx != -1) {
                String header = imageUrl.substring(0, commaIdx);
                String base64Data = imageUrl.substring(commaIdx + 1);
                String mimeType = "image/png";
                if (header.contains("image/jpeg") || header.contains("image/jpg")) {
                    mimeType = "image/jpeg";
                } else if (header.contains("image/webp")) {
                    mimeType = "image/webp";
                } else if (header.contains("image/gif")) {
                    mimeType = "image/gif";
                }
                
                Map<String, Object> imagePart = new HashMap<>();
                Map<String, String> inlineData = new HashMap<>();
                inlineData.put("mimeType", mimeType);
                inlineData.put("data", base64Data);
                imagePart.put("inlineData", inlineData);
                partsList.add(imagePart);
            }
        }
        
        Map<String, Object> textPart = new HashMap<>();
        textPart.put("text", userQuestion);
        partsList.add(textPart);
        
        currentQuestionMap.put("parts", partsList);
        contents.add(currentQuestionMap);

        requestBody.put("contents", contents);

        int maxRetries = 2;
        int attempt = 0;
        Exception lastException = null;
        
        while (attempt <= maxRetries) {
            try {
                @SuppressWarnings("unchecked")
                Map<String, Object> response = restTemplate.postForObject(url, requestBody, Map.class);
                
                if (response != null && response.containsKey("candidates")) {
                    List<?> candidates = (List<?>) response.get("candidates");
                    if (!candidates.isEmpty()) {
                        Map<?, ?> candidate = (Map<?, ?>) candidates.get(0);
                        Map<?, ?> content = (Map<?, ?>) candidate.get("content");
                        List<?> parts = (List<?>) content.get("parts");
                        if (!parts.isEmpty()) {
                            Map<?, ?> part = (Map<?, ?>) parts.get(0);
                            String responseText = (String) part.get("text");
                            
                            Message reply = new Message();
                            reply.setRole("assistant");
                            reply.setContent(responseText);
                            reply.setCreatedAt(Instant.now());
                            return reply;
                        }
                    }
                }
                throw new IllegalStateException("Empty response from Gemini API");
            } catch (Exception e) {
                lastException = e;
                attempt++;
                if (attempt <= maxRetries) {
                    long backoffMs = (long) (Math.pow(2, attempt) * 500);
                    System.out.println("GeminiProvider: attempt " + attempt + " failed. Retrying in " + backoffMs + " ms. Error: " + e.getMessage());
                    Thread.sleep(backoffMs);
                }
            }
        }
        if (lastException != null) {
            throw lastException;
        }
        throw new IllegalStateException("Empty response from Gemini API");
    }
}
