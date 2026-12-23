package com.policypilot.service.impl;

import com.policypilot.service.WebSearchProvider;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

@Service
public class DuckDuckGoSearchProvider implements WebSearchProvider {

    private final RestTemplate restTemplate;

    public DuckDuckGoSearchProvider() {
        org.springframework.http.client.SimpleClientHttpRequestFactory factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(10000);
        this.restTemplate = new RestTemplate(factory);
    }

    @Override
    public boolean isAvailable() {
        return !"true".equalsIgnoreCase(System.getenv("DISABLE_WEB_SEARCH")) &&
               !"true".equalsIgnoreCase(System.getProperty("DISABLE_WEB_SEARCH"));
    }

    @Override
    public String getProviderName() {
        return "duckduckgo";
    }

    @Override
    public String search(String query, int timeoutMs) throws Exception {
        try {
            String url = "https://html.duckduckgo.com/html/?q=" + java.net.URLEncoder.encode(query, "UTF-8");
            org.springframework.http.HttpHeaders headers = new org.springframework.http.HttpHeaders();
            headers.set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36");
            org.springframework.http.HttpEntity<Void> entity = new org.springframework.http.HttpEntity<>(headers);
            org.springframework.http.ResponseEntity<String> response = restTemplate.exchange(url, org.springframework.http.HttpMethod.GET, entity, String.class);
            
            String html = response.getBody();
            if (html != null && !html.isBlank()) {
                org.jsoup.nodes.Document doc = org.jsoup.Jsoup.parse(html);
                org.jsoup.select.Elements results = doc.select(".result");
                StringBuilder snippets = new StringBuilder();
                int count = 0;
                for (org.jsoup.nodes.Element result : results) {
                    org.jsoup.nodes.Element titleEl = result.selectFirst(".result__a");
                    org.jsoup.nodes.Element snippetEl = result.selectFirst(".result__snippet");
                    if (titleEl != null && snippetEl != null) {
                        String title = titleEl.text();
                        String rawUrl = titleEl.attr("href");
                        String snippet = snippetEl.text();
                        
                        String actualUrl = rawUrl;
                        if (rawUrl.contains("uddg=")) {
                            try {
                                String uddg = rawUrl.substring(rawUrl.indexOf("uddg=") + 5);
                                if (uddg.contains("&")) {
                                    uddg = uddg.substring(0, uddg.indexOf("&"));
                                }
                                actualUrl = java.net.URLDecoder.decode(uddg, "UTF-8");
                            } catch (Exception ignored) {}
                        }
                        
                        snippets.append("Source: ").append(title).append(" (").append(actualUrl).append(")\n");
                        snippets.append("Snippet: ").append(snippet).append("\n\n");
                        count++;
                        if (count >= 5) break;
                    }
                }
                if (snippets.length() > 0) {
                    return snippets.toString();
                }
            }
        } catch (Exception e) {
            System.err.println("DuckDuckGo search scraper failed: " + e.getMessage());
        }
        return "DuckDuckGo search returned empty context.";
    }
}
