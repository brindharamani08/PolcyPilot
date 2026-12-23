package com.policypilot.service.impl;

import com.policypilot.service.WebSearchProvider;
import org.springframework.stereotype.Service;

@Service
public class GoogleSearchProvider implements WebSearchProvider {

    @Override
    public boolean isAvailable() {
        return false; // Google Search API is placeholder/disabled by default
    }

    @Override
    public String getProviderName() {
        return "google";
    }

    @Override
    public String search(String query, int timeoutMs) throws Exception {
        throw new UnsupportedOperationException("Google Custom Search API is not currently configured.");
    }
}
