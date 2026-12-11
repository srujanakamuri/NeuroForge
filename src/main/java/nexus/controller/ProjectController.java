package nexus.controller;

import nexus.dto.ProjectMemberDTO;
import nexus.model.Project;
import nexus.model.User;
import nexus.repository.ProjectRepository;
import nexus.repository.UserRepository;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/projects")
@CrossOrigin(origins = "http://localhost:4200")
public class ProjectController {

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private UserRepository userRepository;

    @GetMapping
    public List<Project> getAllProjects() {
        return projectRepository.findAll();
    }

    @GetMapping("/manager/{managerId}")
    public List<Project> getProjectsByManager(@PathVariable Long managerId) {
        return projectRepository.findAll().stream()
                .filter(p -> p.getManager() != null && p.getManager().getId().equals(managerId))
                .collect(Collectors.toList());
    }
        @GetMapping("/user/{userId}")
    public List<Project> getProjectsByUser(@PathVariable Long userId) {
        return projectRepository.findByTeamMembersId(userId);
    }

    @PostMapping
    public ResponseEntity<?> createProject(@RequestBody Project project) {
        if (project.getManager() == null || project.getManager().getId() == null) {
            return ResponseEntity.badRequest().body("Manager ID is required.");
        }
        Optional<User> manager = userRepository.findById(project.getManager().getId());
        if (manager.isPresent()) {
            String role = manager.get().getRole().toString();
            if (role.equals("ADMIN") || role.equals("PROJECT_MANAGER")) {
                return ResponseEntity.ok(projectRepository.save(project));
            } else {
                return ResponseEntity.status(403).body("Access Denied.");
            }
        }
        return ResponseEntity.badRequest().body("Manager not found.");
    }

    @PostMapping("/{projectId}/assign/{userId}")
    public ResponseEntity<?> assignUserToProject(@PathVariable Long projectId, @PathVariable Long userId) {
        var projectOpt = projectRepository.findById(projectId);
        var userOpt = userRepository.findById(userId);

        if (projectOpt.isPresent() && userOpt.isPresent()) {
            Project project = projectOpt.get();
            User user = userOpt.get();
            
            project.getTeamMembers().add(user);
            projectRepository.saveAndFlush(project);
            
            return ResponseEntity.ok("User assigned successfully");
        }
        return ResponseEntity.badRequest().body("Project or User not found");
    }
              // 1. View Members of a Project
    // View Members of a Project
@GetMapping("/{projectId}/members")
public ResponseEntity<?> getProjectMembers(@PathVariable Long projectId) {

    Optional<Project> projectOpt = projectRepository.findById(projectId);

    if (projectOpt.isEmpty()) {
        return ResponseEntity.notFound().build();
    }

    List<ProjectMemberDTO> members = projectOpt.get()
        .getTeamMembers()
        .stream()
        .map(user -> new ProjectMemberDTO(
            user.getId(),
            user.getName(),
            user.getRole() == null ? "UNKNOWN" : user.getRole().toString()
        ))
        .collect(Collectors.toList());

    return ResponseEntity.ok(members);
}

    // 2. Delete a Project (Admin Only)
    @DeleteMapping("/{projectId}")
    public ResponseEntity<?> deleteProject(
            @PathVariable Long projectId,
            @RequestHeader(value = "X-User-Role", required = false) String userRole) {
        
        // SECURITY: Only ADMIN can delete projects
        if (userRole == null || !userRole.equalsIgnoreCase("ADMIN")) {
            return ResponseEntity.status(403).body("Access Denied: Admin only.");
        }

        if (!projectRepository.existsById(projectId)) {
            return ResponseEntity.notFound().build();
        }
        projectRepository.deleteById(projectId);
        return ResponseEntity.ok("Project deleted successfully");
    }
}