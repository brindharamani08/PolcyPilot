package com.policypilot.entity;

import jakarta.persistence.*;
import lombok.*;
import java.util.UUID;

@Entity
@Table(name = "user_settings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class UserSettings {
    @Id
    @Column(name = "user_id")
    private UUID userId;

    @OneToOne
    @MapsId
    @JoinColumn(name = "user_id")
    private User user;

    private String theme = "SYSTEM";
    private String language = "en";
    private boolean emailNotifications = true;
    private boolean pushNotifications = true;
    private boolean queryHistory = true;
}
