package com.policypilot.service;

import com.policypilot.entity.Message;
import java.util.List;

public interface AIProvider {
    boolean isAvailable();
    Message generateResponse(String userQuestion, List<Message> history, String imageUrl, String contextText) throws Exception;
    String getProviderName();
}
