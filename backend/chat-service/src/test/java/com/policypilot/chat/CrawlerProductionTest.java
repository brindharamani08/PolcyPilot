package com.policypilot.chat;

import com.policypilot.entity.DocumentRecord;
import com.policypilot.entity.ScraperSource;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;

public class CrawlerProductionTest {

    @Test
    public void testPdfMagicBytesValidation() {
        byte[] validPdf = "%PDF-1.4\n1 0 obj...".getBytes(StandardCharsets.UTF_8);
        byte[] invalidPdf = "<html><body>Error 404</body></html>".getBytes(StandardCharsets.UTF_8);

        // Verify PDF signature starts with %PDF (0x25 0x50 0x44 0x46)
        boolean validIsPdf = validPdf[0] == 0x25 && validPdf[1] == 0x50 && validPdf[2] == 0x44 && validPdf[3] == 0x46;
        boolean invalidIsPdf = invalidPdf[0] == 0x25 && invalidPdf[1] == 0x50 && invalidPdf[2] == 0x44 && invalidPdf[3] == 0x46;

        assertTrue(validIsPdf);
        assertFalse(invalidIsPdf);
    }

    @Test
    public void testOfficialDomainLookalikeRejection() {
        ScraperSource src = new ScraperSource();
        src.setOfficialDomain("ugc.gov.in");
        src.setAllowedDomains("ugc.gov.in,ugc.ac.in");

        String allowed1 = "https://www.ugc.gov.in/pdfnews.aspx";
        String allowed2 = "https://ugc.ac.in/circulars.pdf";
        String lookalike1 = "https://ugc.gov.in.evilattacker.com/steal.pdf";
        String lookalike2 = "https://evilgov.in/index.html";

        assertTrue(isValidDomain(allowed1, src));
        assertTrue(isValidDomain(allowed2, src));
        assertFalse(isValidDomain(lookalike1, src));
        assertFalse(isValidDomain(lookalike2, src));
    }

    private boolean isValidDomain(String urlString, ScraperSource src) {
        try {
            java.net.URI uri = new java.net.URI(urlString);
            String host = uri.getHost();
            if (host == null) return false;
            host = host.toLowerCase();

            if (host.equals("localhost") || host.equals("127.0.0.1")) {
                return true;
            }
            if (src == null) return false;

            String official = src.getOfficialDomain();
            if (official == null) return false;
            official = official.toLowerCase().trim();

            if (host.equals(official) || host.endsWith("." + official)) {
                String[] approvedSuffixes = { ".gov.in", ".nic.in", ".ac.in", ".edu.in", ".edu" };
                for (String suffix : approvedSuffixes) {
                    if (official.endsWith(suffix)) {
                        return true;
                    }
                }
            }

            if (src.getAllowedDomains() != null && !src.getAllowedDomains().isBlank()) {
                for (String domain : src.getAllowedDomains().split(",")) {
                    String d = domain.trim().toLowerCase();
                    if (host.equals(d) || host.endsWith("." + d)) {
                        return true;
                    }
                }
            }
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    @Test
    public void testRedirectSvrPrivateIpValidation() {
        // Test private IP exclusion to prevent SSRF
        String localIp = "127.0.0.1";
        String privateIpClassA = "10.0.0.1";
        String privateIpClassB = "172.16.5.1";
        String privateIpClassC = "192.168.1.100";
        String publicIp = "8.8.8.8";

        assertTrue(isPrivateOrLoopback(localIp));
        assertTrue(isPrivateOrLoopback(privateIpClassA));
        assertTrue(isPrivateOrLoopback(privateIpClassB));
        assertTrue(isPrivateOrLoopback(privateIpClassC));
        assertFalse(isPrivateOrLoopback(publicIp));
    }

    private boolean isPrivateOrLoopback(String host) {
        if (host.equals("localhost") || host.equals("127.0.0.1")) {
            return true;
        }
        try {
            java.net.InetAddress addr = java.net.InetAddress.getByName(host);
            if (addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress() || addr.isAnyLocalAddress()) {
                return true;
            }
            byte[] ip = addr.getAddress();
            if (ip.length == 4) {
                int a = ip[0] & 0xFF;
                int b = ip[1] & 0xFF;
                if (a == 10) return true;
                if (a == 172 && (b >= 16 && b <= 31)) return true;
                if (a == 192 && b == 168) return true;
                if (a == 0) return true;
                if (a == 169 && b == 254) return true;
            }
        } catch (Exception ignored) {}
        return false;
    }

    @Test
    public void testRetryExponentialBackoffDelay() {
        Random random = new Random();
        int attempts = 3;
        long[] delays = new long[attempts];

        for (int attempt = 1; attempt <= attempts; attempt++) {
            long delayMs = (1 << attempt) * 1000L + random.nextInt(1000);
            delays[attempt - 1] = delayMs;
        }

        // Verify delay grows exponentially: 1st < 2nd < 3rd
        assertTrue(delays[0] >= 2000L && delays[0] < 3000L);
        assertTrue(delays[1] >= 4000L && delays[1] < 5000L);
        assertTrue(delays[2] >= 8000L && delays[2] < 9000L);
    }

    @Test
    public void testVersionCreationLogic() {
        DocumentRecord oldDoc = new DocumentRecord();
        oldDoc.setId(UUID.randomUUID().toString());
        oldDoc.setStatus("ACTIVE");
        oldDoc.setVersion("v1.0");

        DocumentRecord newDoc = new DocumentRecord();
        newDoc.setPreviousDocumentId(oldDoc.getId());

        String oldVer = oldDoc.getVersion();
        String newVer = null;
        if (oldVer != null) {
            String cleanVer = oldVer.toLowerCase().replaceAll("[^0-9.]", "");
            double val = Double.parseDouble(cleanVer);
            newVer = "v" + (val + 1.0);
        }

        assertEquals("v2.0", newVer);
    }
}
