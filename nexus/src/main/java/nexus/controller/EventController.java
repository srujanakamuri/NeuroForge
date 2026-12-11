package nexus.controller;

import nexus.model.SystemEvent;
import nexus.repository.SystemEventRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/events")
@CrossOrigin(origins = "http://localhost:4200")
public class EventController {

    @Autowired
    private SystemEventRepository eventRepository;

    @GetMapping
    public List<SystemEvent> getAllEvents() {
        return eventRepository.findAll();
    }
}
