package nexus.controller;

import nexus.model.Project;
import nexus.model.User;
import nexus.repository.ProjectRepository;
import nexus.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/projects")
@CrossOrigin(origins = "http://localhost:4200")
public class ProjectController {

    @Autowired
    private ProjectRepository projectRepository;

    @Autowired
    private UserRepository userRepository;

    // Get ALL projects (For Admin)
    @GetMapping
    public List<Project> getAllProjects() {
        return projectRepository.findAll();
    }

    // Get ONLY assigned projects (For Developers, Testers, DevOps)
    @GetMapping("/user/{userId}")
    public List<Project> getUserProjects(@PathVariable Long userId) {
        return projectRepository.findByTeamMembersId(userId);
    }
    // Get projects managed by a Project Manager
@GetMapping("/manager/{managerId}")
public List<Project> getManagerProjects(@PathVariable Long managerId) {
    return projectRepository.findByManagerId(managerId);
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
                return ResponseEntity.status(403).body("Access Denied: Only Admins and Project Managers can create projects.");
            }
        }
        return ResponseEntity.badRequest().body("Manager not found.");
    }

    // ASSIGN USER TO PROJECT (This was missing!)
    @PostMapping("/{projectId}/assign/{userId}")
    public ResponseEntity<?> assignUserToProject(@PathVariable Long projectId, @PathVariable Long userId) {
        Optional<Project> projectOpt = projectRepository.findById(projectId);
        Optional<User> userOpt = userRepository.findById(userId);

        if (projectOpt.isPresent() && userOpt.isPresent()) {
            Project project = projectOpt.get();
            User user = userOpt.get();
            
            // Add user to the team members set
            project.getTeamMembers().add(user);
            projectRepository.save(project);
            
            return ResponseEntity.ok("User assigned successfully to project.");
        }
        return ResponseEntity.badRequest().body("Project or User not found.");
    }
}