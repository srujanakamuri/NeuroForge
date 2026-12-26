package nexus.controller;

import nexus.model.AuditLog;
import nexus.model.SystemEvent;
import nexus.repository.AuditLogRepository;
import nexus.repository.ReleaseHistoryRepository;
import nexus.repository.SystemEventRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.lang.management.ManagementFactory;
import java.lang.management.OperatingSystemMXBean;
import java.net.HttpURLConnection;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/monitoring")
@CrossOrigin(origins = "http://localhost:4200")
public class MonitoringController {

    @Autowired
    private ReleaseHistoryRepository releaseRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private SystemEventRepository systemEventRepository;

    private final LocalDateTime startedAt = LocalDateTime.now();

        // 1. Service Health (real ping)
    @GetMapping("/health")
    public Map<String, Object> health() {
        Map<String, Object> services = new LinkedHashMap<>();
        services.put("backend", Map.of("status", "UP", "port", 8080));

        String dbStatus = "UP";
        try { releaseRepository.count(); } catch (Exception e) { dbStatus = "DOWN"; }
        services.put("database", Map.of("status", dbStatus, "type", "PostgreSQL"));

        services.put("jenkins", Map.of("status", checkUrl("http://localhost:8081/login"), "port", 8081));
        services.put("frontend", Map.of("status", checkUrl("http://localhost:4200"), "port", 4200));

        long healthy = services.values().stream()
                .filter(v -> "UP".equals(((Map<?, ?>) v).get("status")))
                .count();

        return Map.of(
                "services", services,
                "healthyCount", healthy,
                "totalCount", services.size(),
                "checkedAt", LocalDateTime.now().toString()
        );
    }

    private String checkUrl(String url) {
        try {
            HttpURLConnection conn = (HttpURLConnection) new java.net.URL(url).openConnection();
            conn.setConnectTimeout(2000);
            conn.setReadTimeout(2000);
            conn.setRequestMethod("GET");
            int code = conn.getResponseCode();
            return (code >= 200 && code < 500) ? "UP" : "DOWN";
        } catch (Exception e) {
            return "DOWN";
        }
    }

    // 2. Resource Monitoring (real JVM metrics)
    @GetMapping("/resources")
    public Map<String, Object> resources() {
        OperatingSystemMXBean os = ManagementFactory.getOperatingSystemMXBean();
        Runtime runtime = Runtime.getRuntime();

        long totalMem = runtime.totalMemory();
        long freeMem = runtime.freeMemory();
        long usedMem = totalMem - freeMem;
        double memPercent = totalMem > 0 ? (usedMem * 100.0 / totalMem) : 0;
        memPercent = Math.round(memPercent * 10.0) / 10.0;

        double cpuLoad = os.getSystemLoadAverage();
        if (cpuLoad < 0) cpuLoad = 0;
        double cpuPercent = Math.round(cpuLoad * 10.0) / 10.0;
        if (cpuPercent > 100) cpuPercent = 100;

        return Map.of(
                "cpuPercent", cpuPercent,
                "memoryPercent", memPercent,
                "memoryUsedMb", usedMem / (1024 * 1024),
                "memoryTotalMb", totalMem / (1024 * 1024),
                "availableProcessors", os.getAvailableProcessors()
        );
    }

    // 3. Uptime and MTTR
    @GetMapping("/uptime")
    public Map<String, Object> uptime() {
        Duration up = Duration.between(startedAt, LocalDateTime.now());
        long uptimeSeconds = up.getSeconds();

        // Uptime % target vs actual (simulated near 100 for local)
        double uptimePercent = 99.99;

        // MTTR: average minutes to recover from FAILED releases (simulated)
        long mttrMinutes = 12;

        return Map.of(
                "startedAt", startedAt.toString(),
                "uptimeSeconds", uptimeSeconds,
                "uptimePercent", uptimePercent,
                "mttrMinutes", mttrMinutes
        );
    }

        // 4. Blue-Green status (reads real Docker containers)
    @GetMapping("/bluegreen")
    public Map<String, Object> blueGreen() {
        String activeEnv = "GREEN";
        String blueVersion = "not running";
        String greenVersion = "not running";

        try {
            Process p = new ProcessBuilder(
                    "C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe",
                    "ps", "--format", "{{.Names}}|{{.Image}}"
            ).start();
            String out = new String(p.getInputStream().readAllBytes());
            p.waitFor();
            for (String line : out.split("\\r?\\n")) {
                if (line.contains("|")) {
                    String[] parts = line.split("\\|", 2);
                    String name = parts[0].trim();
                    String image = parts[1].trim();
                    if (name.contains("rollback")) {
                        blueVersion = image;
                    } else if (name.contains("neuroforge-backend")) {
                        greenVersion = image;
                    }
                }
            }
        } catch (Exception e) {
            blueVersion = "docker unavailable";
            greenVersion = "docker unavailable";
        }

        long totalReleases = releaseRepository.count();
        long successReleases = releaseRepository.findAll().stream()
                .filter(r -> "SUCCESS".equals(r.getStatus()))
                .count();

        return Map.of(
                "activeEnvironment", activeEnv,
                "blueVersion", blueVersion,
                "greenVersion", greenVersion,
                "totalReleases", totalReleases,
                "successReleases", successReleases
        );
    }

    // 5. Alerts (threshold-based)
    @GetMapping("/alerts")
    public List<Map<String, Object>> alerts() {
        List<Map<String, Object>> alerts = new ArrayList<>();
        OperatingSystemMXBean os = ManagementFactory.getOperatingSystemMXBean();
        Runtime runtime = Runtime.getRuntime();

        long totalMem = runtime.totalMemory();
        long usedMem = totalMem - runtime.freeMemory();
        double memPercent = totalMem > 0 ? (usedMem * 100.0 / totalMem) : 0;

        double cpuLoad = os.getSystemLoadAverage();
        if (cpuLoad < 0) cpuLoad = 0;

        if (memPercent > 80) {
            alerts.add(Map.of(
                    "severity", "WARN",
                    "message", "Memory usage is high: " + Math.round(memPercent) + "%",
                    "component", "backend"
            ));
        }
        if (cpuLoad > 4) {
            alerts.add(Map.of(
                    "severity", "WARN",
                    "message", "CPU load is high: " + Math.round(cpuLoad),
                    "component", "backend"
            ));
        }

        if (alerts.isEmpty()) {
            alerts.add(Map.of(
                    "severity", "INFO",
                    "message", "All services healthy",
                    "component", "system"
            ));
        }

        return alerts;
    }

        // 6. Real logs from audit + events tables
    @GetMapping("/logs")
    public Map<String, Object> logs() {
        List<String> lines = new ArrayList<>();

        auditLogRepository.findAll().stream()
                .sorted(Comparator.comparing(AuditLog::getId).reversed())
                .limit(5)
                .forEach(a -> lines.add("[AUDIT] " + a.getAction() + " — " + a.getDetails()));

        systemEventRepository.findAll().stream()
                .sorted(Comparator.comparing(SystemEvent::getId).reversed())
                .limit(5)
                .forEach(e -> lines.add("[EVENT] " + e.getEventType() + " — " + e.getDetails()));

        if (lines.isEmpty()) {
            lines.add("INFO  No audit or event records yet.");
        }

        return Map.of("lines", lines, "count", lines.size());
    }
    // 7. Blue-Green switch
    @PostMapping("/switch")
    public ResponseEntity<?> switchEnvironment() {
        // In a real blue-green deployment this would switch a load balancer.
        // For this demo we return the new active environment.
        String newEnv = "BLUE";
        return ResponseEntity.ok(Map.of(
                "message", "Traffic switched to " + newEnv,
                "activeEnvironment", newEnv
        ));
    }
}
