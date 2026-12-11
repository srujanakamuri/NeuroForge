package nexus.controller;

import nexus.model.Sprint;
import nexus.repository.SprintRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/sprints")
@CrossOrigin(origins = "http://localhost:4200")
public class SprintController {

    @Autowired
    private SprintRepository sprintRepository;

    @GetMapping
    public List<Sprint> getAllSprints() {
        return sprintRepository.findAll();
    }

    @PostMapping
    public Sprint createSprint(@RequestBody Sprint sprint) {
        if (sprint.getStatus() == null) sprint.setStatus("PLANNED");
        return sprintRepository.save(sprint);
    }

    @PutMapping("/{id}/status/{status}")
    public ResponseEntity<?> updateSprintStatus(@PathVariable Long id, @PathVariable String status) {
        return sprintRepository.findById(id).map(sprint -> {
            sprint.setStatus(status);
            sprintRepository.save(sprint);
            return ResponseEntity.ok("Sprint status updated");
        }).orElse(ResponseEntity.notFound().build());
    }
}