package nexus.model;

import jakarta.persistence.*;

@Entity
@Table(name = "pipeline_stages")
public class PipelineStage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String stageName;
    private String status;
    private Long executionTimeMs;

    // Empty constructor (Required by Spring Data JPA)
    public PipelineStage() {}

    // Parameterized constructor (Required for our dummy data)
    public PipelineStage(Long id, String stageName, String status, Long executionTimeMs) {
        this.id = id;
        this.stageName = stageName;
        this.status = status;
        this.executionTimeMs = executionTimeMs;
    }

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getStageName() { return stageName; }
    public void setStageName(String stageName) { this.stageName = stageName; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Long getExecutionTimeMs() { return executionTimeMs; }
    public void setExecutionTimeMs(Long executionTimeMs) { this.executionTimeMs = executionTimeMs; }
}