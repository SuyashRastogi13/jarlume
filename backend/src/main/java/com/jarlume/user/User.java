package com.jarlume.user;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/**
 * JPA entity: one object = one row in the "users" table.
 * Entities stay inside the backend; the API returns UserResponse instead,
 * so the password hash can never leak into a reply.
 */
@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 100)
    private String passwordHash;

    @Column(name = "full_name", nullable = false, length = 100)
    private String fullName;

    /** False for someone who only signs in with Google; the hash is then of a random text. */
    @Column(name = "has_password", nullable = false)
    private boolean hasPassword = true;

    /** Google's number for this person, once they signed in with Google. */
    @Column(name = "google_id")
    private String googleId;

    /** Goes up with "Sign out everywhere"; sign-ins from an earlier round no longer count. Changed only by the query for it. */
    @Column(name = "sign_in_round", nullable = false, updatable = false)
    private int signInRound;

    /** Where the person is, such as Asia/Kolkata, so emails go out in their evening or morning. */
    @Column(name = "time_zone", nullable = false, length = 60)
    private String timeZone = "UTC";

    /** The month-end summary. Off after "Unsubscribe" or in Settings. Password resets still go out. */
    @Column(name = "summary_emails", nullable = false)
    private boolean summaryEmails = true;

    /** Reminders before a subscription renews or a card bill is due. */
    @Column(name = "reminder_emails", nullable = false)
    private boolean reminderEmails = false;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public User(String email, String passwordHash, String fullName) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.fullName = fullName;
    }

    public String firstName() {
        return firstName(fullName);
    }

    public static String firstName(String fullName) {
        return fullName.strip().split("\\s+")[0];
    }
}
