package com.policypilot.service.impl;

import com.policypilot.entity.Message;
import com.policypilot.service.AIProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.server.ResponseStatusException;

import jakarta.annotation.PostConstruct;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

@Service
public class OllamaProvider implements AIProvider {

    @Value("${app.ollama.endpoint:http://localhost:11434}")
    private String ollamaEndpoint;

    @Value("${app.ollama.model:llama3}")
    private String ollamaModel;

    @Value("${app.ollama.vision-model:llava}")
    private String ollamaVisionModel;

    @Value("${app.ollama.timeout:60000}")
    private int timeoutMs;

    @Value("${app.ollama.concurrency-limit:5}")
    private int concurrencyLimit;

    @Value("${app.ollama.rate-limit.enabled:true}")
    private boolean rateLimitEnabled;

    @Value("${app.ollama.rate-limit.requests:30}")
    private int rateLimitRequests;

    @Value("${app.ollama.rate-limit.duration-ms:60000}")
    private long rateLimitDurationMs;

    private RestTemplate restTemplate;
    private Semaphore concurrencySemaphore;
    private final Map<String, List<Long>> requestTimestamps = new ConcurrentHashMap<>();

    @PostConstruct
    public void init() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(timeoutMs);
        this.restTemplate = new RestTemplate(factory);
        this.concurrencySemaphore = new Semaphore(concurrencyLimit);
    }

    @Override
    public boolean isAvailable() {
        // Checks if Ollama endpoint is running and responding
        try {
            String url = ollamaEndpoint.replaceAll("/+$", "") + "/api/tags";
            Map<?, ?> response = restTemplate.getForObject(url, Map.class);
            return response != null;
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    public String getProviderName() {
        return "Ollama";
    }

    public String getOllamaEndpoint() {
        return ollamaEndpoint;
    }

    public String getOllamaModel() {
        return ollamaModel;
    }

    @Override
    public Message generateResponse(String userQuestion, List<Message> history, String imageUrl, String contextText) throws Exception {
        // 1. Resource Protection / Rate Limiting per User
        if (rateLimitEnabled) {
            verifyRateLimit();
        }

        // 2. GPU Concurrency Semaphore (Queuing with timeout)
        boolean acquired = false;
        try {
            acquired = concurrencySemaphore.tryAcquire(8, TimeUnit.SECONDS); // queue up to 8 seconds
            if (!acquired) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "The GPU server is currently busy processing other requests. Please try again in a few moments.");
            }
            return executeOllamaRequest(userQuestion, history, imageUrl, contextText);
        } finally {
            if (acquired) {
                concurrencySemaphore.release();
            }
        }
    }

    private Message executeOllamaRequest(String userQuestion, List<Message> history, String imageUrl, String contextText) throws Exception {
        String url = ollamaEndpoint.replaceAll("/+$", "") + "/api/chat";
        boolean hasImage = imageUrl != null && imageUrl.startsWith("data:image/");
        String activeModel = hasModelInstalled(hasImage ? ollamaVisionModel : ollamaModel) ? (hasImage ? ollamaVisionModel : ollamaModel) : "llava";

        // Build system instructions
        StringBuilder systemInstruction = new StringBuilder();
        if (contextText != null && !contextText.trim().isEmpty() && !contextText.contains("No specific matching documents found")) {
            // Grounded Policy Chat System Prompt
            systemInstruction.append("You are PolicyPilot, an advanced AI compliance assistant for educational policies and regulations.\n")
                    .append("Your answers MUST be strictly grounded in the provided policy document excerpts.\n")
                    .append("If the excerpts do not contain enough information to answer the question, or if no excerpts are provided, reply with exactly:\n")
                    .append("\"I couldn't find a relevant answer to your question in the available policy documents. I won't make assumptions or provide an unsupported answer. We'll notify you once the relevant information has been found.\"\n")
                    .append("Do not fabricate information, dates, rules, or citations.\n")
                    .append("At the very end of your response, you MUST append a structured citations JSON block specifying exactly which sections, clauses, and pages you used to construct your response, in this format:\n")
                    .append("[CITATIONS_START]\n")
                    .append("[\n")
                    .append("  {\n")
                    .append("    \"documentTitle\": \"Exact title of the policy document used\",\n")
                    .append("    \"page\": 3,\n")
                    .append("    \"section\": \"Section 6\",\n")
                    .append("    \"clause\": \"6.1\",\n")
                    .append("    \"excerpt\": \"Short sentence/phrase matching the evidence\"\n")
                    .append("  }\n")
                    .append("]\n")
                    .append("[CITATIONS_END]\n")
                    .append("Only include a section or clause field if it is explicitly mentioned in the excerpt text. If not mentioned, omit those fields or set them to null.\n\n")
                    .append("Relevant policy excerpts for this question:\n").append(contextText).append("\n\n");
        } else {
            // General Chat System Prompt
            systemInstruction.append("You are PolicyPilot, a general-purpose AI assistant. Answer the user naturally.\n")
                    .append("Do NOT mention any policy documents or state that the answer is not in the repository.\n\n");
        }

        // Add dynamically generated follow-up suggestion rules
        systemInstruction.append("Additionally, at the absolute end of your response, you MUST append 2 to 4 short, natural, relevant follow-up questions for the user, in this exact format on a new line:\n")
                .append("[SUGGESTIONS_START]\n")
                .append("Question 1?|Question 2?|Question 3?\n")
                .append("[SUGGESTIONS_END]\n");

        List<Map<String, Object>> messages = new ArrayList<>();
        messages.add(Map.of("role", "system", "content", systemInstruction.toString()));

        // Add conversation history
        int startIdx = Math.max(0, history.size() - 6);
        for (int i = startIdx; i < history.size(); i++) {
            Message hMsg = history.get(i);
            messages.add(Map.of("role", hMsg.getRole(), "content", hMsg.getContent()));
        }

        // Add latest user query
        Map<String, Object> userMessage = new HashMap<>();
        userMessage.put("role", "user");
        userMessage.put("content", userQuestion);

        if (hasImage) {
            int commaIdx = imageUrl.indexOf(",");
            if (commaIdx != -1) {
                String base64Data = imageUrl.substring(commaIdx + 1);
                userMessage.put("images", List.of(base64Data));
            }
        }
        messages.add(userMessage);

        Map<String, Object> requestBody = new HashMap<>();
        requestBody.put("model", activeModel);
        requestBody.put("messages", messages);
        requestBody.put("stream", false);

        @SuppressWarnings("unchecked")
        Map<String, Object> response = restTemplate.postForObject(url, requestBody, Map.class);
        if (response != null && response.containsKey("message")) {
            Map<?, ?> messageMap = (Map<?, ?>) response.get("message");
            String responseText = (String) messageMap.get("content");

            Message reply = new Message();
            reply.setRole("assistant");
            reply.setContent(responseText);
            reply.setCreatedAt(Instant.now());
            return reply;
        }

        throw new IllegalStateException("Empty response received from Ollama model: " + activeModel);
    }

    private boolean hasModelInstalled(String modelName) {
        try {
            String url = ollamaEndpoint.replaceAll("/+$", "") + "/api/tags";
            Map<?, ?> response = restTemplate.getForObject(url, Map.class);
            if (response != null && response.containsKey("models")) {
                List<?> models = (List<?>) response.get("models");
                for (Object m : models) {
                    if (m instanceof Map) {
                        String name = (String) ((Map<?, ?>) m).get("name");
                        if (name != null && (name.contains(modelName) || modelName.contains(name))) {
                            return true;
                        }
                    }
                }
            }
        } catch (Exception ignored) {}
        return false;
    }

    private void verifyRateLimit() {
        ServletRequestAttributes attributes = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
        if (attributes == null) {
            return; // called outside an active HTTP request context (e.g. unit test)
        }

        String userId = attributes.getRequest().getHeader("X-User-Id");
        if (userId == null || userId.isBlank()) {
            return;
        }

        long now = System.currentTimeMillis();
        List<Long> timestamps = requestTimestamps.computeIfAbsent(userId, k -> new ArrayList<>());

        synchronized (timestamps) {
            // Remove outdated timestamps
            timestamps.removeIf(t -> now - t > rateLimitDurationMs);
            if (timestamps.size() >= rateLimitRequests) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "You have exceeded the maximum request limit allowed. Please wait a moment before trying again.");
            }
            timestamps.add(now);
        }
    }
}
