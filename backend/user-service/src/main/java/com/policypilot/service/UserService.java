package com.policypilot.service;

import com.policypilot.dto.*;
import com.policypilot.entity.UserSettings;
import org.springframework.data.domain.*;
import java.util.UUID;

public interface UserService {
    AuthDtos.UserView me(UUID id);
    AuthDtos.UserView update(UUID id, ProfileDtos.Update request);
    void password(UUID id, ProfileDtos.Password request);
    UserSettings settings(UUID id);
    UserSettings settings(UUID id, ProfileDtos.Settings request);
    Page<AuthDtos.UserView> users(Pageable pageable, String query);
    void disable(UUID id);
    void delete(UUID id);
    AuthDtos.UserView uploadAvatar(UUID id, org.springframework.web.multipart.MultipartFile file);
    org.springframework.core.io.Resource getAvatar(String filename);
}
