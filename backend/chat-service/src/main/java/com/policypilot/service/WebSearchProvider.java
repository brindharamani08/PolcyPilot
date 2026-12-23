package com.policypilot.service;

public interface WebSearchProvider {
    String search(String query, int timeoutMs) throws Exception;
    boolean isAvailable();
    String getProviderName();
}
