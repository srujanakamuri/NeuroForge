package nexus.service;

import nexus.model.SystemEvent;
import nexus.repository.SystemEventRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class EventPublisher {

    @Autowired
    private SystemEventRepository eventRepository;

    public void publish(String eventType, String details) {
        // Simulate Kafka Producer
        System.out.println("📡 [KAFKA EVENT PUBLISHED] -> Type: " + eventType + " | Details: " + details);
        
        // Save to DB for audit/notification history
        eventRepository.save(new SystemEvent(eventType, details));
    }
}
