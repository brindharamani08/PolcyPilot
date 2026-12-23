package com.policypilot.service.impl;

import com.policypilot.dto.*;
import com.policypilot.entity.*;
import com.policypilot.exception.NotFoundException;
import com.policypilot.repository.*;
import com.policypilot.service.UserService;
import org.springframework.data.domain.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.io.IOException;
import java.nio.file.*;
import java.util.*;

@Service
@Transactional
public class UserServiceImpl implements UserService {

    private final UserRepository users;
    private final UserSettingsRepository settings;
    private final PasswordEncoder encoder;
    private final Path root = Paths.get("./data/avatars").toAbsolutePath().normalize();

    public UserServiceImpl(UserRepository users, UserSettingsRepository settings, PasswordEncoder encoder) {
        this.users = users;
        this.settings = settings;
        this.encoder = encoder;
    }

    @Override
    public AuthDtos.UserView me(UUID id) {
        return view(user(id));
    }

    @Override
    public AuthDtos.UserView update(UUID id, ProfileDtos.Update r) {
        User u = user(id);
        u.setDisplayName(r.name().trim());
        u.setDesignation(r.designation());
        u.setAvatarUrl(r.avatarUrl());
        u.setPhone(r.phone());
        users.save(u);
        return view(u);
    }

    @Override
    public void password(UUID id, ProfileDtos.Password r) {
        User u = user(id);
        if (!encoder.matches(r.currentPassword(), u.getPasswordHash())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
        u.setPasswordHash(encoder.encode(r.newPassword()));
        users.save(u);
    }

    @Override
    public UserSettings settings(UUID id) {
        return settings.findById(id).orElseGet(() -> {
            UserSettings s = new UserSettings();
            s.setUser(user(id));
            return settings.save(s);
        });
    }

    @Override
    public UserSettings settings(UUID id, ProfileDtos.Settings r) {
        UserSettings s = settings(id);
        s.setTheme(r.theme());
        s.setLanguage(r.language());
        s.setEmailNotifications(r.emailNotifications());
        s.setPushNotifications(r.pushNotifications());
        s.setQueryHistory(r.queryHistory());
        return settings.save(s);
    }

    @Override
    public Page<AuthDtos.UserView> users(Pageable p, String q) {
        if (q != null && !q.trim().isEmpty()) {
            return users.findByDisplayNameContainingIgnoreCaseOrEmailContainingIgnoreCase(q.trim(), q.trim(), p)
                    .map(this::view);
        }
        return users.findAll(p).map(this::view);
    }

    @Override
    public void disable(UUID id) {
        User u = user(id);
        u.setEnabled(false);
        users.save(u);
    }

    @Override
    @Transactional
    public void delete(UUID id) {
        User u = user(id);
        users.deleteFeedbackByUserId(id);
        users.deleteCitationsByUserId(id);
        users.deleteMessagesByUserId(id);
        users.deleteConversationsByUserId(id);
        users.delete(u);
    }

    private User user(UUID id) {
        return users.findById(id).orElseThrow(() -> new NotFoundException("User not found"));
    }

    private AuthDtos.UserView view(User u) {
        Set<String> rs = new HashSet<>();
        u.getRoles().forEach(x -> rs.add(x.getName().name()));
        return new AuthDtos.UserView(
                u.getId(),
                u.getDisplayName(),
                u.getEmail(),
                rs,
                u.getAvatarUrl(),
                u.getDesignation(),
                u.getPhone()
        );
    }

    @Override
    public AuthDtos.UserView uploadAvatar(UUID id, MultipartFile file) {
        User u = user(id);
        
        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File is empty");
        }
        
        String contentType = file.getContentType();
        if (contentType == null || !contentType.startsWith("image/")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only image files are allowed");
        }
        
        if (file.getSize() > 5 * 1024 * 1024) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File size must not exceed 5MB");
        }
        
        try {
            Files.createDirectories(root);
            
            String originalFilename = file.getOriginalFilename();
            String ext = "jpg";
            if (originalFilename != null && originalFilename.contains(".")) {
                ext = originalFilename.substring(originalFilename.lastIndexOf(".") + 1);
            }
            
            String filename = id.toString() + "-" + System.currentTimeMillis() + "." + ext;
            Path targetPath = root.resolve(filename).normalize();
            
            try (DirectoryStream<Path> stream = Files.newDirectoryStream(root, id.toString() + "-*")) {
                for (Path entry : stream) {
                    Files.deleteIfExists(entry);
                }
            } catch (IOException ignored) {}
            
            Files.copy(file.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);
            
            String avatarUrl = "/api/v1/profile/avatar/" + filename;
            u.setAvatarUrl(avatarUrl);
            users.save(u);
            
            return view(u);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to store avatar: " + e.getMessage());
        }
    }

    @Override
    public Resource getAvatar(String filename) {
        try {
            Path p = root.resolve(filename).normalize();
            if (!p.startsWith(root) || !Files.isRegularFile(p)) {
                throw new NotFoundException("Avatar not found");
            }
            return new UrlResource(p.toUri());
        } catch (java.net.MalformedURLException e) {
            throw new NotFoundException("Avatar not found");
        }
    }
}
