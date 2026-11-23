package nexus.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "audit_logs")
public class AuditLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String action; // e.g., "APPROVED_USER", "CREATED_PROJECT"
    private String performedBy; // e.g., "Srujana Kamuri"
    private String details; // e.g., "Approved user: tester@nexus.com"
    private LocalDateTime timestamp = LocalDateTime.now();

    public AuditLog() {}
    public AuditLog(String action, String performedBy, String details) {
        this.action = action;
        this.performedBy = performedBy;
        this.details = details;
    }

    public Long getId() { return id; }
    public String getAction() { return action; }
    public String getPerformedBy() { return performedBy; }
    public String getDetails() { return details; }
    public LocalDateTime getTimestamp() { return timestamp; }
}
