package com.policypilot.config;

import com.policypilot.entity.*;
import com.policypilot.repository.RoleRepository;
import com.policypilot.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Component
public class DatabaseInitializer implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.seed-email:}")
    private String adminSeedEmail;

    @Value("${app.admin.seed-password:}")
    private String adminSeedPassword;

    @Value("${app.admin.seed-name:Admin}")
    private String adminSeedName;

    public DatabaseInitializer(RoleRepository roleRepository, UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) throws Exception {
        // 1. Seed Roles
        Role adminRole = getOrCreateRole(RoleName.ADMIN);
        Role userRole = getOrCreateRole(RoleName.USER);

        // 2. Optionally seed initial admin from environment variables (ADMIN_EMAIL / ADMIN_PASSWORD)
        if (adminSeedEmail != null && !adminSeedEmail.isBlank()
                && adminSeedPassword != null && !adminSeedPassword.isBlank()) {
            createAdminIfAbsent(adminSeedEmail, adminSeedPassword, adminSeedName, adminRole);
        }
    }

    private Role getOrCreateRole(RoleName roleName) {
        Optional<Role> roleOpt = roleRepository.findByName(roleName);
        if (roleOpt.isPresent()) {
            return roleOpt.get();
        }
        Role role = new Role();
        role.setName(roleName);
        return roleRepository.save(role);
    }

    private void createAdminIfAbsent(String email, String password, String name, Role adminRole) {
        if (!userRepository.existsByEmailIgnoreCase(email)) {
            User admin = new User();
            admin.setId(UUID.randomUUID());
            admin.setEmail(email.toLowerCase().trim());
            admin.setDisplayName(name);
            admin.setPasswordHash(passwordEncoder.encode(password));
            admin.setEnabled(true);
            admin.setEmailVerified(true);
            admin.setRoles(Set.of(adminRole));
            userRepository.save(admin);
        }
    }
}
