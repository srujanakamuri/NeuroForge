package nexus.controller;

import nexus.model.*;
import nexus.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/tasks")
@CrossOrigin(origins = "http://localhost:4200")
public class TaskController {

    @Autowired
    private TaskRepository taskRepository;

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private UserRepository userRepository;

    // NEW: Get all tasks for reports
    @GetMapping("/all")
    public List<Task> getAllTasks() {
        return taskRepository.findAll();
    }

    @GetMapping("/project/{projectId}")
    public List<Task> getTasksByProject(@PathVariable Long projectId) {
        return taskRepository.findByProjectId(projectId);
    }

    @PostMapping
    public ResponseEntity<?> createTask(@RequestBody Task task) {
        if (task.getProject() == null || task.getProject().getId() == null) {
            return ResponseEntity.badRequest().body("Project ID is required.");
        }
        if (task.getAssignedUser() == null || task.getAssignedUser().getId() == null) {
            return ResponseEntity.badRequest().body("Assigned User ID is required.");
        }

        Optional<Project> project = projectRepository.findById(task.getProject().getId());
        Optional<User> user = userRepository.findById(task.getAssignedUser().getId());

        if (project.isPresent() && user.isPresent()) {
            task.setStatus(TaskStatus.TODO);
            return ResponseEntity.ok(taskRepository.save(task));
        }
        return ResponseEntity.badRequest().body("Project or User not found.");
    }

    @PutMapping("/{taskId}/status/{newStatus}")
    public ResponseEntity<?> updateTaskStatus(@PathVariable Long taskId, @PathVariable String newStatus) {
        Optional<Task> taskOpt = taskRepository.findById(taskId);
        if (taskOpt.isPresent()) {
            Task task = taskOpt.get();
            task.setStatus(TaskStatus.valueOf(newStatus.toUpperCase()));
            taskRepository.save(task);
            return ResponseEntity.ok("Status updated successfully");
        }
        return ResponseEntity.badRequest().body("Task not found");
    }
}