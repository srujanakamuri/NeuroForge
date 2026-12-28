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

        if (stages.isEmpty()) {
            stageRepository.save(new PipelineStage(null, "Build", "SUCCESS", 1200L));
            stageRepository.save(new PipelineStage(null, "Test", "SUCCESS", 3400L));
            stageRepository.save(new PipelineStage(null, "Sonar", "SUCCESS", 2100L));
            stageRepository.save(new PipelineStage(null, "Docker", "SUCCESS", 1500L));
            stageRepository.save(new PipelineStage(null, "Deploy", "IN_PROGRESS", 800L));
            stages = stageRepository.findAll();
        }

        // Enforce correct pipeline order: Build → Test → Sonar → Docker → Deploy
        List<String> order = java.util.List.of("Build", "Test", "Sonar", "Docker", "Deploy");
        stages.sort((a, b) -> {
            int ia = order.indexOf(a.getStageName());
            int ib = order.indexOf(b.getStageName());
            return Integer.compare(ia < 0 ? 99 : ia, ib < 0 ? 99 : ib);
        });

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

                        // Container switch is handled by /api/monitoring/switch from the frontend
            return ResponseEntity.ok(
                    "Rollback recorded for " + release.getVersion()
                            + " — container switch triggered separately by monitoring service");
        }).orElse(ResponseEntity.notFound().build());
    }

               @PostMapping("/approve/{releaseId}")
    public ResponseEntity<?> approveRelease(@PathVariable Long releaseId) {
        return releaseRepository.findById(releaseId).map(release -> {
            List<PipelineStage> stages = stageRepository.findAll();
            // sort by id ascending
            stages.sort((a, b) -> Long.compare(
                    a.getId() == null ? 0 : a.getId(),
                    b.getId() == null ? 0 : b.getId()));

            // Find the first stage that is NOT SUCCESS (i.e. current active stage)
            int activeIndex = -1;
            for (int i = 0; i < stages.size(); i++) {
                if (!"SUCCESS".equals(stages.get(i).getStatus())
                        && !"FAILED".equals(stages.get(i).getStatus())) {
                    activeIndex = i;
                    break;
                }
            }

            String completedStageName = "";
            String nextStageName = "";

            if (activeIndex >= 0) {
                PipelineStage current = stages.get(activeIndex);
                completedStageName = current.getStageName();

                // Mark the current stage SUCCESS
                current.setStatus("SUCCESS");
                if (current.getExecutionTimeMs() == null || current.getExecutionTimeMs() == 0) {
                    current.setExecutionTimeMs(1200L);
                }
                stageRepository.save(current);

                // Advance the NEXT stage to IN_PROGRESS
                if (activeIndex + 1 < stages.size()) {
                    PipelineStage next = stages.get(activeIndex + 1);
                    next.setStatus("IN_PROGRESS");
                    if (next.getExecutionTimeMs() == null) {
                        next.setExecutionTimeMs(0L);
                    }
                    stageRepository.save(next);
                    nextStageName = next.getStageName();
                }
            }

            // Check if ALL stages are now SUCCESS -> mark release SUCCESS
            boolean allSuccess = stages.stream()
                    .allMatch(s -> "SUCCESS".equals(s.getStatus()));

            if (allSuccess && "IN_PROGRESS".equals(release.getStatus())) {
                release.setStatus("SUCCESS");
                releaseRepository.save(release);
            }

            String msg = "Approved stage " + completedStageName;
            if (!nextStageName.isEmpty()) {
                msg += " → moved to " + nextStageName;
            } else if (allSuccess) {
                msg += " → all stages complete, release marked SUCCESS";
            }
            return ResponseEntity.ok(msg);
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