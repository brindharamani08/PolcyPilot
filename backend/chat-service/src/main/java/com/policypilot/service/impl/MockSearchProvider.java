package com.policypilot.service.impl;

import com.policypilot.service.WebSearchProvider;
import org.springframework.stereotype.Service;

@Service
public class MockSearchProvider implements WebSearchProvider {

    @Override
    public boolean isAvailable() {
        return true;
    }

    @Override
    public String getProviderName() {
        return "mock";
    }

    @Override
    public String search(String query, int timeoutMs) throws Exception {
        String q = query.toLowerCase();
        if (q.contains("president of india")) {
            return "Draupadi Murmu is the current President of India, assuming office on July 25, 2022.";
        }
        if (q.contains("java version") || q.contains("latest java")) {
            return "The latest stable release of Java is Java 21, released in September 2023. Feature releases include Java 22.";
        }
        if (q.contains("rbi rules") || q.contains("rbi notification")) {
            return "The Reserve Bank of India (RBI) recently issued updated guidelines on banking lending rates and digital transaction security protocols.";
        }
        return "Search query online details for: " + query;
    }
}
