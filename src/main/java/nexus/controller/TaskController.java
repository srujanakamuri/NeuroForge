package nexus.controller;

import nexus.model.Task;
import nexus.model.TaskStatus;
import nexus.repository.ProjectRepository;
import nexus.repository.TaskRepository;
import nexus.service.EventPublisher;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/tasks")
@CrossOrigin(origins = "http://localhost:4200")
public class TaskController {

    @Autowired
    private TaskRepository taskRepository;

    @GetMapping("/all")
    public List<Task> getAllTasks() {
        return taskRepository.findAll();
    }

    @GetMapping("/project/{projectId}")
    public List<Task> getTasksByProject(@PathVariable Long projectId) {
        return taskRepository.findByProjectId(projectId);
    }

            @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private EventPublisher eventPublisher;

    @PostMapping
    public Task createTask(@RequestBody Task task) {
        if (task.getStatus() == null) {
            task.setStatus(TaskStatus.TODO);
        }
        
        // Ensure the task is linked to a real project from the database
        if (task.getProject() != null && task.getProject().getId() != null) {
            var realProject = projectRepository.findById(task.getProject().getId());
            realProject.ifPresent(task::setProject);
        }

                       Task savedTask = taskRepository.save(task);
        // Get the project name instead of the ID for a better UI
        String projectName = savedTask.getProject() != null ? savedTask.getProject().getProjectName() : "Unknown Project";
        eventPublisher.publish("TASK_CREATED", "Task '" + savedTask.getTitle() + "' was created in project: " + projectName);
        return savedTask;
    }

    @PutMapping("/{taskId}/status/{newStatus}")
    public ResponseEntity<?> updateTaskStatus(@PathVariable Long taskId, @PathVariable String newStatus) {
        return taskRepository.findById(taskId).map(task -> {
                        task.setStatus(TaskStatus.valueOf(newStatus));
            taskRepository.saveAndFlush(task);
            eventPublisher.publish("TASK_STATUS_UPDATED", "Task '" + task.getTitle() + "' moved to " + newStatus);
            return ResponseEntity.ok("Status updated");
        }).orElse(ResponseEntity.notFound().build());
    }
        // DELETE A TASK (Admin Only)
        @DeleteMapping("/{taskId}")
    public ResponseEntity<?> deleteTask(
            @PathVariable Long taskId,
            @RequestHeader(value = "X-User-Role", required = false) String userRole) {
        
        // SECURITY: Only ADMIN can delete tasks
        if (userRole == null || !userRole.equalsIgnoreCase("ADMIN")) {
            return ResponseEntity.status(403).body("Access Denied: Admin only.");
        }

        if (!taskRepository.existsById(taskId)) {
            return ResponseEntity.notFound().build();
        }
        taskRepository.deleteById(taskId);
        return ResponseEntity.ok("Task deleted successfully");
    }
}