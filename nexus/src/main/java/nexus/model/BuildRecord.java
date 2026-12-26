package nexus.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "build_records")
public class BuildRecord {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String buildNumber;
    private String branch;
    private String status;
    private Long durationSeconds;
    private LocalDateTime createdAt = LocalDateTime.now();

    public BuildRecord() {}

    public BuildRecord(String buildNumber, String branch, String status, Long durationSeconds) {
        this.buildNumber = buildNumber;
        this.branch = branch;
        this.status = status;
        this.durationSeconds = durationSeconds;
    }

    public Long getId() { return id; }
    public String getBuildNumber() { return buildNumber; }
    public void setBuildNumber(String buildNumber) { this.buildNumber = buildNumber; }
    public String getBranch() { return branch; }
    public void setBranch(String branch) { this.branch = branch; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Long getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(Long durationSeconds) { this.durationSeconds = durationSeconds; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
