package nexus.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "system_events")
public class SystemEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String eventType; // e.g., "TASK_CREATED", "TASK_COMPLETED"
    private String details;
    private LocalDateTime timestamp = LocalDateTime.now();

    public SystemEvent() {}
    public SystemEvent(String eventType, String details) {
        this.eventType = eventType;
        this.details = details;
    }

    public Long getId() { return id; }
    public String getEventType() { return eventType; }
    public String getDetails() { return details; }
    public LocalDateTime getTimestamp() { return timestamp; }
}
