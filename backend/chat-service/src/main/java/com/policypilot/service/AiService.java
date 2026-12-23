package com.policypilot.service;

import com.policypilot.entity.Message;
import java.util.List;

public interface AiService {
    Message generateResponse(String userQuestion, List<Message> history, String imageUrl);
}
