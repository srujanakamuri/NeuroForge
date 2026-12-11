package nexus.controller;

import nexus.model.PipelineStage;
import nexus.model.ReleaseHistory;
import nexus.model.Task;
import nexus.repository.PipelineStageRepository;
import nexus.repository.ReleaseHistoryRepository;
import nexus.repository.TaskRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/devops")
@CrossOrigin(origins = "http://localhost:4200")
public class DevOpsController {

    @Autowired
    private PipelineStageRepository stageRepository;

    @Autowired
    private ReleaseHistoryRepository releaseRepository;
    
    @Autowired
    private TaskRepository taskRepository;

    // Get current pipeline status
    @GetMapping("/pipeline")
    public List<PipelineStage> getPipelineStages() {
        List<PipelineStage> stages = stageRepository.findAll();
        
        // If no pipeline exists, simulate a fresh one
        if (stages.isEmpty()) {
            stageRepository.save(new PipelineStage(null, "Build", "SUCCESS", 1200L));
            stageRepository.save(new PipelineStage(null, "Test", "SUCCESS", 3400L));
            stageRepository.save(new PipelineStage(null, "Sonar", "SUCCESS", 2100L));
            stageRepository.save(new PipelineStage(null, "Docker", "SUCCESS", 1500L));
            stageRepository.save(new PipelineStage(null, "Deploy", "IN_PROGRESS", 800L));
            return stageRepository.findAll();
        }
        return stages;
    }

    // Get dashboard summary metrics (Calculated from REAL data)
    @GetMapping("/metrics")
    public java.util.Map<String, Object> getMetrics() {
        long totalTasks = taskRepository.count();
        long completedTasks = taskRepository.findAll().stream()
                .filter(t -> t.getStatus() != null && t.getStatus().toString().equals("COMPLETED"))
                .count();
                
        double successRate = totalTasks > 0 ? ((double) completedTasks / totalTasks) * 100 : 0.0;
        // Round to 1 decimal place
        successRate = Math.round(successRate * 10.0) / 10.0;

        return java.util.Map.of(
            "dailyBuilds", totalTasks, // Using total tasks as a proxy for build activity
            "successRate", successRate, // Real success rate based on completed tasks
            "avgDeploymentTime", 4.2, // Hardcoded average deployment time (in minutes)
            "buildStages", 5
        );
    }

    // Get release history
    @GetMapping("/releases")
    public List<ReleaseHistory> getReleaseHistory() {
        List<ReleaseHistory> releases = releaseRepository.findAll();
        if (releases.isEmpty()) {
            // Create a baseline release history
            releaseRepository.save(createRelease("v1.0", "SUCCESS", 5));
            releaseRepository.save(createRelease("v1.1", "SUCCESS", 2));
            releaseRepository.save(createRelease("v1.2", "FAILED", 1));
            return releaseRepository.findAll();
        }
        return releases;
    }

        // Rollback a release
    @PostMapping("/rollback/{releaseId}")
    public ResponseEntity<?> rollbackRelease(@PathVariable Long releaseId) {
        return releaseRepository.findById(releaseId).map(release -> {
            release.setStatus("ROLLED_BACK");
            releaseRepository.save(release);
            return ResponseEntity.ok("Rollback successful to " + release.getVersion());
        }).orElse(ResponseEntity.notFound().build());
    }

        @PostMapping("/approve/{releaseId}")
    public ResponseEntity<?> approveRelease(@PathVariable Long releaseId) {
        return releaseRepository.findById(releaseId).map(release -> {
            release.setStatus("SUCCESS");
            releaseRepository.save(release);
            
            List<PipelineStage> stages = stageRepository.findAll();
            for (PipelineStage stage : stages) {
                if (stage.getStatus().equals("IN_PROGRESS")) {
                    stage.setStatus("SUCCESS");
                    stage.setExecutionTimeMs(1200L);
                    stageRepository.save(stage);
                }
            }
            return ResponseEntity.ok("Release Approved");
        }).orElse(ResponseEntity.notFound().build());
    }

    // Trigger a new deployment
    @PostMapping("/deploy")
    public ResponseEntity<?> triggerDeployment() {
        // Clear the old pipeline
        stageRepository.deleteAll();

        // Create a fresh pipeline starting at BUILD
        stageRepository.save(new PipelineStage(null, "Build", "IN_PROGRESS", 0L));
        stageRepository.save(new PipelineStage(null, "Test", "PENDING", 0L));
        stageRepository.save(new PipelineStage(null, "Sonar", "PENDING", 0L));
        stageRepository.save(new PipelineStage(null, "Docker", "PENDING", 0L));
        stageRepository.save(new PipelineStage(null, "Deploy", "PENDING", 0L));

        // Create a new release history entry
        ReleaseHistory newRelease = new ReleaseHistory();
        newRelease.setVersion("v" + (releaseRepository.count() + 1) + ".0");
        newRelease.setReleaseDate(LocalDateTime.now());
        newRelease.setStatus("IN_PROGRESS");
        releaseRepository.save(newRelease);

        return ResponseEntity.ok("New deployment triggered!");
    }
    
    // Helper method to create releases
    private ReleaseHistory createRelease(String version, String status, int daysAgo) {
        ReleaseHistory r = new ReleaseHistory();
        r.setVersion(version);
        r.setReleaseDate(LocalDateTime.now().minusDays(daysAgo));
        r.setStatus(status);
        return r;
    }
}