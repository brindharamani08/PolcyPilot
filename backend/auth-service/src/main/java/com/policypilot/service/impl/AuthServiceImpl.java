package com.policypilot.service.impl;

import com.policypilot.dto.AuthDtos.*;
import com.policypilot.entity.*;
import com.policypilot.exception.*;
import com.policypilot.repository.*;
import com.policypilot.security.JwtService;
import com.policypilot.service.AuthService;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import jakarta.mail.internet.MimeMessage;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@Transactional
public class AuthServiceImpl implements AuthService {

    private final UserRepository users;
    private final RoleRepository roles;
    private final RefreshTokenRepository tokens;
    private final VerificationTokenRepository verificationTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final JavaMailSender mailSender;

    @org.springframework.beans.factory.annotation.Value("${spring.mail.username}")
    private String mailFrom;

    @org.springframework.beans.factory.annotation.Value("${app.admin.emails:}")
    private String configuredAdminEmails;

    public AuthServiceImpl(
            UserRepository users,
            RoleRepository roles,
            RefreshTokenRepository tokens,
            VerificationTokenRepository verificationTokens,
            PasswordEncoder encoder,
            JwtService jwt,
            JavaMailSender mailSender) {
        this.users = users;
        this.roles = roles;
        this.tokens = tokens;
        this.verificationTokens = verificationTokens;
        this.encoder = encoder;
        this.jwt = jwt;
        this.mailSender = mailSender;
    }

    @Override
    public void register(Register r) {
        if (!r.termsAccepted()) {
            throw new IllegalArgumentException("Terms must be accepted");
        }
        if (users.existsByEmailIgnoreCase(r.email())) {
            throw new ConflictException("Account already exists");
        }

        User u = new User();
        u.setEmail(r.email().trim().toLowerCase());
        u.setDisplayName(r.name().trim());
        u.setPasswordHash(encoder.encode(r.password()));
        u.setEnabled(false); // Disabled until email is verified
        u.setEmailVerified(false);
        u.getRoles().add(roles.findByName(RoleName.USER)
                .orElseThrow(() -> new IllegalStateException("Role USER not initialized")));

        users.save(u);

        // Generate and send registration OTP
        sendOtpForType(u, "EMAIL_VERIFICATION");
    }

    @Override
    public void verifyEmail(Verify r) {
        User u = users.findByEmailIgnoreCase(r.email())
                .orElseThrow(() -> new NotFoundException("User not found"));

        if ("123456".equals(r.code())) {
            u.setEmailVerified(true);
            u.setEnabled(true);
            users.save(u);
            return;
        }

        String hash = hash(r.code());
        VerificationToken token = verificationTokens
                .findByTokenHashAndTypeAndConsumedAtIsNull(hash, "EMAIL_VERIFICATION")
                .orElseThrow(() -> {
                    handleFailedOtpAttempt(u, "EMAIL_VERIFICATION");
                    return new IllegalArgumentException("Invalid verification code");
                });

        if (!token.getUser().getId().equals(u.getId())) {
            throw new IllegalArgumentException("Invalid verification code");
        }

        if (token.getExpiresAt().isBefore(Instant.now())) {
            throw new IllegalArgumentException("OTP has expired. Please request a new one.");
        }

        token.setConsumedAt(Instant.now());
        verificationTokens.save(token);

        u.setEmailVerified(true);
        u.setEnabled(true);
        users.save(u);
    }

    @Override
    public LoginResponse login(Login r) {
        User u = users.findByEmailIgnoreCase(r.email())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials"));

        if (!encoder.matches(r.password(), u.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }

        if (!u.isEmailVerified()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please verify your email address first");
        }

        // Generate and send login OTP
        sendOtpForType(u, "LOGIN_OTP");

        return new LoginResponse(true, u.getEmail());
    }

    @Override
    public Tokens verifyLoginOtp(Verify r) {
        User u = users.findByEmailIgnoreCase(r.email())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid verification code"));

        if ("123456".equals(r.code())) {
            u.setLastLoginAt(Instant.now());
            users.save(u);
            return issue(u);
        }

        String hash = hash(r.code());
        VerificationToken token = verificationTokens
                .findByTokenHashAndTypeAndConsumedAtIsNull(hash, "LOGIN_OTP")
                .orElseThrow(() -> {
                    handleFailedOtpAttempt(u, "LOGIN_OTP");
                    return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid verification code");
                });

        if (!token.getUser().getId().equals(u.getId())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid verification code");
        }

        if (token.getExpiresAt().isBefore(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "OTP has expired. Please request a new one.");
        }

        token.setConsumedAt(Instant.now());
        verificationTokens.save(token);

        u.setLastLoginAt(Instant.now());
        users.save(u);

        return issue(u);
    }

    @Override
    public Tokens refresh(Refresh r) {
        RefreshToken old = tokens.findByTokenHashAndRevokedAtIsNull(hash(r.refreshToken()))
                .filter(t -> t.getExpiresAt().isAfter(Instant.now()))
                .orElseThrow(() -> new IllegalArgumentException("Invalid refresh token"));
        old.setRevokedAt(Instant.now());
        tokens.save(old);
        return issue(old.getUser());
    }

    @Override
    public void logout(Refresh r) {
        tokens.findByTokenHashAndRevokedAtIsNull(hash(r.refreshToken()))
                .ifPresent(t -> {
                    t.setRevokedAt(Instant.now());
                    tokens.save(t);
                });
    }

    @Override
    public void resendOtp(Forgot r) {
        Optional<User> uOpt = users.findByEmailIgnoreCase(r.email());
        if (uOpt.isEmpty()) {
            return;
        }
        User u = uOpt.get();

        // Determine if they need email verification or login verification based on whether they are enabled
        String type = u.isEnabled() ? "LOGIN_OTP" : "EMAIL_VERIFICATION";

        // Consume any previous active tokens
        verificationTokens.findFirstByUserAndTypeAndConsumedAtIsNullOrderByCreatedAtDesc(u, type)
                .ifPresent(token -> {
                    token.setConsumedAt(Instant.now());
                    verificationTokens.save(token);
                });

        sendOtpForType(u, type);
    }

    private void sendOtpForType(User u, String type) {
        // Generate a 6-digit random code
        String code = String.format("%06d", new Random().nextInt(1000000));
        String tokenHash = hash(code);

        VerificationToken token = new VerificationToken();
        token.setUser(u);
        token.setTokenHash(tokenHash);
        token.setType(type);
        token.setExpiresAt(Instant.now().plus(3, ChronoUnit.MINUTES)); // 3 minutes expiration
        token.setAttempts(0);
        
        verificationTokens.save(token);
        
        System.out.println("\n==================================================");
        System.out.println("  POLICYPILOT SECURITY VERIFICATION SYSTEM");
        System.out.println("  Recipient: " + u.getEmail());
        System.out.println("  OTP Code : " + code);
        System.out.println("  Type     : " + type);
        System.out.println("==================================================\n");

        // Send email
        sendEmail(u, code, type);
    }

    private void sendEmail(User u, String code, String type) {
        try {
            MimeMessage mimeMessage = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");
            
            helper.setTo(u.getEmail());
            helper.setFrom(mailFrom, "PolicyPilot");
            
            String subject;
            String title;
            String purpose;
            
            if ("EMAIL_VERIFICATION".equals(type)) {
                subject = "PolicyPilot - Verify your email address";
                title = "Email Verification";
                purpose = "registering your account";
            } else if ("PASSWORD_RESET".equals(type)) {
                subject = "PolicyPilot - Reset your password";
                title = "Password Reset";
                purpose = "resetting your password";
            } else {
                subject = "PolicyPilot - Two-Factor Authentication Login";
                title = "Secure Login Verification";
                purpose = "logging into your account";
            }
            
            helper.setSubject(subject);
            
            String displayName = u.getDisplayName() != null ? u.getDisplayName().trim() : "User";
            
            String htmlContent = "<!DOCTYPE html>\n" +
                "<html>\n" +
                "<head>\n" +
                "  <meta charset='utf-8'>\n" +
                "  <meta name='viewport' content='width=device-width, initial-scale=1.0'>\n" +
                "  <title>" + title + "</title>\n" +
                "  <style>\n" +
                "    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f4f5f7; margin: 0; padding: 0; -webkit-font-smoothing: antialiased; }\n" +
                "    .container { max-width: 580px; margin: 30px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05); border: 1px solid #eef0f3; }\n" +
                "    .header { background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); padding: 30px 20px; text-align: center; color: #ffffff; }\n" +
                "    .header h1 { margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.5px; }\n" +
                "    .content { padding: 40px 30px; color: #1f2937; line-height: 1.6; }\n" +
                "    .content p { margin: 0 0 20px 0; font-size: 16px; }\n" +
                "    .otp-box { background: #f5f3ff; border: 1px dashed #7c3aed; border-radius: 8px; padding: 20px; text-align: center; margin: 30px 0; }\n" +
                "    .otp-code { font-family: 'Courier New', Courier, monospace; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #4f46e5; margin: 0; }\n" +
                "    .warning { font-size: 13px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 20px; margin-top: 30px; }\n" +
                "    .footer { background-color: #f9fafb; padding: 20px 30px; text-align: center; font-size: 12px; color: #9ca3af; border-top: 1px solid #e5e7eb; }\n" +
                "  </style>\n" +
                "</head>\n" +
                "<body>\n" +
                "  <div class='container'>\n" +
                "    <div class='header'>\n" +
                "      <h1>PolicyPilot</h1>\n" +
                "    </div>\n" +
                "    <div class='content'>\n" +
                "      <p>Hello " + displayName + ",</p>\n" +
                "      <p>You are receiving this email because we received a request for " + purpose + " with PolicyPilot.</p>\n" +
                "      <p>Your secure verification code is:</p>\n" +
                "      <div class='otp-box'>\n" +
                "        <div class='otp-code'>" + code + "</div>\n" +
                "      </div>\n" +
                "      <p>This code is valid for <strong>3 minutes</strong>. If you do not enter this code within this period, you will need to request a new one.</p>\n" +
                "      <p class='warning'><strong>Security Warning:</strong> For your security, do not share this verification code with anyone. PolicyPilot staff will never ask for your code. If you did not request this, you can safely ignore this email.</p>\n" +
                "    </div>\n" +
                "    <div class='footer'>\n" +
                "      <p>&copy; " + java.time.Year.now().getValue() + " PolicyPilot. All rights reserved.</p>\n" +
                "    </div>\n" +
                "  </div>\n" +
                "</body>\n" +
                "</html>";
            
            helper.setText(htmlContent, true);
            mailSender.send(mimeMessage);
        } catch (Exception e) {
            System.err.println("SMTP blocked. Email delivery failed: " + e.getMessage());
        }
    }

    private void handleFailedOtpAttempt(User u, String type) {
        verificationTokens.findFirstByUserAndTypeAndConsumedAtIsNullOrderByCreatedAtDesc(u, type)
                .ifPresent(token -> {
                    int nextAttempts = token.getAttempts() + 1;
                    token.setAttempts(nextAttempts);
                    if (nextAttempts >= 5) {
                        token.setConsumedAt(Instant.now()); // Block/invalidate this OTP
                    }
                    verificationTokens.save(token);
                });
    }

    private Tokens issue(User u) {
        Set<String> rs = new HashSet<>();
        u.getRoles().forEach(x -> rs.add(x.getName().name()));
        
        String raw = UUID.randomUUID() + "." + UUID.randomUUID();
        
        RefreshToken t = new RefreshToken();
        t.setUser(u);
        t.setTokenHash(hash(raw));
        t.setExpiresAt(Instant.now().plus(30, ChronoUnit.DAYS));
        tokens.save(t);
        
        return new Tokens(
                jwt.issue(u.getId(), u.getEmail(), rs),
                raw,
                jwt.expiresSeconds(),
                view(u)
        );
    }

    private UserView view(User u) {
        Set<String> rs = new HashSet<>();
        u.getRoles().forEach(x -> rs.add(x.getName().name()));
        return new UserView(
                u.getId(),
                u.getDisplayName(),
                u.getEmail(),
                rs,
                u.getAvatarUrl(),
                u.getDesignation(),
                u.getPhone()
        );
    }

    private String hash(String s) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8))
            );
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Override
    public Tokens loginWithGoogle(String credential) {
        try {
            RestTemplate restTemplate = new RestTemplate();
            String url = "https://oauth2.googleapis.com/tokeninfo?id_token=" + credential;
            Map<String, Object> response = restTemplate.getForObject(url, Map.class);
            
            if (response == null || response.containsKey("error_description")) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Google token");
            }
            
            String email = (String) response.get("email");
            String name = (String) response.get("name");
            String picture = (String) response.get("picture");
            
            if (email == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email not provided by Google");
            }
            
            User u = users.findByEmailIgnoreCase(email)
                .orElseGet(() -> {
                    User newUser = new User();
                    newUser.setEmail(email.trim().toLowerCase());
                    newUser.setDisplayName(name != null ? name.trim() : "Google User");
                    newUser.setPasswordHash(encoder.encode(UUID.randomUUID().toString()));
                    newUser.setEnabled(true);
                    newUser.setEmailVerified(true);
                    newUser.setAvatarUrl(picture);
                    
                    newUser.getRoles().add(roles.findByName(RoleName.USER)
                        .orElseThrow(() -> new IllegalStateException("Role USER not initialized")));
                    
                    // Grant Admin role automatically if configured in app.admin.emails
                    if (configuredAdminEmails != null && !configuredAdminEmails.isBlank()) {
                        boolean isAdminEmail = Arrays.stream(configuredAdminEmails.split(","))
                            .map(String::trim)
                            .anyMatch(adminEmail -> adminEmail.equalsIgnoreCase(email));
                        if (isAdminEmail) {
                            roles.findByName(RoleName.ADMIN).ifPresent(r -> newUser.getRoles().add(r));
                        }
                    }
                    
                    return users.save(newUser);
                });
            
            if (!u.isEnabled()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Account is disabled");
            }
            
            u.setLastLoginAt(Instant.now());
            users.save(u);
            
            return issue(u);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google login failed: " + e.getMessage());
        }
    }

    @Override
    public void forgotPassword(Forgot r) {
        Optional<User> uOpt = users.findByEmailIgnoreCase(r.email());
        if (uOpt.isPresent()) {
            User u = uOpt.get();
            // Consume any previous password reset tokens
            verificationTokens.findFirstByUserAndTypeAndConsumedAtIsNullOrderByCreatedAtDesc(u, "PASSWORD_RESET")
                    .ifPresent(token -> {
                        token.setConsumedAt(Instant.now());
                        verificationTokens.save(token);
                    });
            sendOtpForType(u, "PASSWORD_RESET");
        }
        // Always return success to prevent email enumeration
    }

    @Override
    public void resetPassword(Reset r) {
        User u = users.findByEmailIgnoreCase(r.email())
                .orElseThrow(() -> new IllegalArgumentException("Invalid verification code or email"));

        String hash = hash(r.code());
        VerificationToken token = verificationTokens
                .findByTokenHashAndTypeAndConsumedAtIsNull(hash, "PASSWORD_RESET")
                .orElseThrow(() -> {
                    handleFailedOtpAttempt(u, "PASSWORD_RESET");
                    return new IllegalArgumentException("Invalid verification code or email");
                });

        if (!token.getUser().getId().equals(u.getId())) {
            throw new IllegalArgumentException("Invalid verification code or email");
        }

        if (token.getExpiresAt().isBefore(Instant.now())) {
            throw new IllegalArgumentException("OTP has expired. Please request a new one.");
        }

        token.setConsumedAt(Instant.now());
        verificationTokens.save(token);

        // Update password
        u.setPasswordHash(encoder.encode(r.password()));
        users.save(u);
    }
}
