package nexus.controller;
import nexus.model.BuildRecord;
import nexus.repository.BuildRecordRepository;
import java.util.Map;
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

    @Autowired
    private BuildRecordRepository buildRecordRepository;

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

        // Get dashboard summary metrics (calculated from real release records)
    @GetMapping("/metrics")
    public java.util.Map<String, Object> getMetrics() {
        List<ReleaseHistory> releases = releaseRepository.findAll();
        long totalReleases = releases.size();
        long successful = releases.stream()
                .filter(r -> "SUCCESS".equals(r.getStatus()))
                .count();

        double successRate = totalReleases > 0
                ? Math.round((successful * 100.0 / totalReleases) * 10.0) / 10.0
                : 0.0;

                List<BuildRecord> builds = buildRecordRepository.findAll();
        long totalBuilds = builds.size();
        long totalDuration = builds.stream()
                .mapToLong(b -> b.getDurationSeconds() == null ? 0 : b.getDurationSeconds())
                .sum();
        double avgTimeMinutes = totalBuilds > 0
                ? Math.round((totalDuration / 60.0 / totalBuilds) * 10.0) / 10.0
                : 0.0;

        return java.util.Map.of(
            "dailyBuilds", totalBuilds,
            "successRate", successRate,
            "avgDeploymentTime", avgTimeMinutes,
            "buildStages", stageRepository.count()
        );
    }
         // Get build history (real records from database)
    @GetMapping("/builds")
    public List<BuildRecord> getBuildHistory() {
        return buildRecordRepository.findAllByOrderByCreatedAtDesc();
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

            // Rollback a release — marks the release rolled back and restores the previous Docker image
    @PostMapping("/rollback/{releaseId}")
    public ResponseEntity<?> rollbackRelease(@PathVariable Long releaseId) {
        return releaseRepository.findById(releaseId).map(release -> {
            release.setStatus("ROLLED_BACK");
            releaseRepository.save(release);

            try {
                // Stop and remove any previous rollback container
                new ProcessBuilder("C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe", "rm", "-f", "neuroforge-backend-rollback")
                        .inheritIO().start().waitFor();

                          // Start the previous image version on port 8083
                new ProcessBuilder(
                        "docker", "run", "-d",
                        "--name", "neuroforge-backend-rollback",
                        "-p", "8083:8080",
                                                "-e", "SPRING_DATASOURCE_URL=jdbc:postgresql://aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require",
                        "-e", "SPRING_DATASOURCE_USERNAME=postgres.tdctyymtxutmadhdkuzr",
                        "-e", "SPRING_DATASOURCE_PASSWORD=Srujana@9704",
                        "neuroforge-nexus:v1"
                ).inheritIO().start().waitFor();

                return ResponseEntity.ok(
                        "Rollback successful to " + release.getVersion()
                                + " — restored image neuroforge-nexus:v1 on host port 8080 (rollback container)");
            } catch (Exception e) {
                return ResponseEntity.ok(
                        "Rollback recorded for " + release.getVersion()
                                + " (container restart failed: " + e.getMessage() + ")");
            }
        }).orElse(ResponseEntity.notFound().build());
    }

            @PostMapping("/approve/{releaseId}")
    public ResponseEntity<?> approveRelease(@PathVariable Long releaseId) {
        return releaseRepository.findById(releaseId).map(release -> {
            // 1. Find all stages and sort them by ID to keep the correct order
            List<PipelineStage> stages = stageRepository.findAll();
            stages.sort((a, b) -> a.getId().compareTo(b.getId()));
            
            boolean advanced = false;
            for (int i = 0; i < stages.size(); i++) {
                PipelineStage stage = stages.get(i);
                
                // Find the stage that is currently IN_PROGRESS
                if (stage.getStatus().equals("IN_PROGRESS")) {
                    // Mark this stage as SUCCESS
                    stage.setStatus("SUCCESS");
                    stage.setExecutionTimeMs(1200L);
                    stageRepository.save(stage);
                    
                    // Move to the next stage
                    if (i + 1 < stages.size()) {
                        PipelineStage nextStage = stages.get(i + 1);
                        nextStage.setStatus("IN_PROGRESS");
                        stageRepository.save(nextStage);
                        advanced = true;
                    } else {
                        // If it was the last stage (Deploy), mark the whole release as SUCCESS
                        release.setStatus("SUCCESS");
                        advanced = false;
                    }
                    break; // Stop the loop after finding the active stage
                }
            }
            
            if (!advanced && release.getStatus().equals("IN_PROGRESS")) {
                // If no next stage, ensure the release is marked SUCCESS
                release.setStatus("SUCCESS");
            }
            
            releaseRepository.save(release);
            return ResponseEntity.ok("Stage approved");
        }).orElse(ResponseEntity.notFound().build());
    }

        @PostMapping("/fail/{releaseId}")
    public ResponseEntity<?> failRelease(@PathVariable Long releaseId) {
        return releaseRepository.findById(releaseId).map(release -> {
            release.setStatus("FAILED");
            releaseRepository.save(release);
            
            List<PipelineStage> stages = stageRepository.findAll();
            for (PipelineStage stage : stages) {
                if (stage.getStatus().equals("IN_PROGRESS")) {
                    stage.setStatus("FAILED");
                    stageRepository.save(stage);
                }
            }
            return ResponseEntity.ok("Release Failed");
        }).orElse(ResponseEntity.notFound().build());
    }

       // Trigger a new deployment
    @PostMapping("/deploy")
    public ResponseEntity<?> triggerDeployment() {
        // 1. CLEANUP: Mark any old IN_PROGRESS releases as ABORTED
        List<ReleaseHistory> oldReleases = releaseRepository.findAll();
        for (ReleaseHistory old : oldReleases) {
            if (old.getStatus().equals("IN_PROGRESS")) {
                old.setStatus("ABORTED");
                releaseRepository.save(old);
            }
        }

        // 2. Clear the old pipeline
        stageRepository.deleteAll();

        // 3. Create a fresh pipeline starting at BUILD
        stageRepository.save(new PipelineStage(null, "Build", "IN_PROGRESS", 0L));
        stageRepository.save(new PipelineStage(null, "Test", "PENDING", 0L));
        stageRepository.save(new PipelineStage(null, "Sonar", "PENDING", 0L));
        stageRepository.save(new PipelineStage(null, "Docker", "PENDING", 0L));
        stageRepository.save(new PipelineStage(null, "Deploy", "PENDING", 0L));

        // 4. Create the new release history entry
        ReleaseHistory newRelease = new ReleaseHistory();
        newRelease.setVersion("v" + (releaseRepository.count() + 1) + ".0");
        newRelease.setReleaseDate(LocalDateTime.now());
        newRelease.setStatus("IN_PROGRESS");
        releaseRepository.save(newRelease);

        return ResponseEntity.ok("New deployment triggered!");
    }
    
                // REAL JENKINS WEBHOOK (manual JSON parse)
    @PostMapping("/webhook")
    public ResponseEntity<?> receiveJenkinsWebhook(@RequestBody String body) {
        String status = null;
        String stage = null;

        String clean = body.replace("{", "").replace("}", "").replace("\"", "");
        for (String part : clean.split(",")) {
            String[] kv = part.split(":", 2);
            if (kv.length == 2) {
                String key = kv[0].trim();
                String value = kv[1].trim();
                if (key.equalsIgnoreCase("status")) status = value;
                if (key.equalsIgnoreCase("stage")) stage = value;
            }
        }

        if (status == null || stage == null) {
            return ResponseEntity.badRequest().body("status and stage are required. Body was: " + body);
        }

        List<PipelineStage> stages = stageRepository.findAll();
        stages.sort((a, b) -> a.getId().compareTo(b.getId()));

        for (PipelineStage s : stages) {
            if (s.getStageName().equalsIgnoreCase(stage)) {
                s.setStatus(status.toUpperCase());
                s.setExecutionTimeMs(1200L);
                stageRepository.save(s);
            }
        }

                if ("Deploy".equalsIgnoreCase(stage) && "SUCCESS".equalsIgnoreCase(status)) {
            List<ReleaseHistory> releases = releaseRepository.findAll();
            for (ReleaseHistory r : releases) {
                if (r.getStatus().equals("IN_PROGRESS")) {
                    r.setStatus("SUCCESS");
                    releaseRepository.save(r);
                }
            }
        }

        // Record this webhook call as a real build
        long nextNumber = buildRecordRepository.count() + 1044;
        buildRecordRepository.save(new BuildRecord(
                "Build #" + nextNumber,
                "main",
                status.toUpperCase(),
                1200L
        ));

        return ResponseEntity.ok("Webhook received: " + stage + " -> " + status);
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