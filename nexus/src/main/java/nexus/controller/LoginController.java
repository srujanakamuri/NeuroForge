package nexus.controller;

import nexus.model.AuditLog;
import nexus.model.User;
import nexus.repository.AuditLogRepository;
import nexus.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost:4200")
public class LoginController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody User loginRequest) {
        Optional<User> user = userRepository.findByEmail(loginRequest.getEmail());
        if (user.isPresent() && user.get().getPasswordHash().equals(loginRequest.getPasswordHash())) {
            
            if (!user.get().isActive()) {
                return ResponseEntity.status(403).body("Account has been deactivated. Contact Admin.");
            }

            if (!user.get().isApproved() && !user.get().getRole().toString().equals("ADMIN")) {
                return ResponseEntity.status(403).body("Account pending Admin approval.");
            }
            return ResponseEntity.ok(user.get());
        }
        return ResponseEntity.status(401).body("Invalid email or password");
    }
    
    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody User newUser) {
        if (userRepository.findByEmail(newUser.getEmail()).isPresent()) {
            return ResponseEntity.badRequest().body("Email already in use");
        }
        newUser.setApproved(newUser.getRole().toString().equals("ADMIN"));
        newUser.setActive(true);
        return ResponseEntity.ok(userRepository.save(newUser));
    }

    @GetMapping("/users")
    public ResponseEntity<?> getAllUsers() {
        return ResponseEntity.ok(userRepository.findAll());
    }

    @GetMapping("/pending")
    public ResponseEntity<?> getPendingUsers() {
        List<User> pendingUsers = userRepository.findByIsApprovedFalse();
        List<Map<String, Object>> response = new ArrayList<>();
        for (User u : pendingUsers) {
            Map<String, Object> map = new HashMap<>();
            map.put("id", u.getId());
            map.put("name", u.getName());
            map.put("email", u.getEmail());
            map.put("role", u.getRole().toString());
            response.add(map);
        }
        return ResponseEntity.ok(response);
    }

    @PostMapping("/approve/{id}")
    public ResponseEntity<?> approveUser(@PathVariable("id") Long id) {
        Optional<User> user = userRepository.findById(id);
        if (user.isPresent()) {
            user.get().setApproved(true);
            userRepository.save(user.get());
            auditLogRepository.save(new AuditLog("APPROVED_USER", "Admin", "Approved user: " + user.get().getEmail()));
            return ResponseEntity.ok(java.util.Map.of("message", "User approved successfully"));
        }
        return ResponseEntity.badRequest().body(java.util.Map.of("error", "User not found"));
    }

    @PutMapping("/toggle-status/{id}")
    public ResponseEntity<?> toggleUserStatus(@PathVariable("id") Long id) {
        Optional<User> user = userRepository.findById(id);
        if (user.isPresent()) {
            User u = user.get();
            u.setActive(!u.isActive());
            userRepository.save(u);
            auditLogRepository.save(new AuditLog(
                u.isActive() ? "ACTIVATED_USER" : "DEACTIVATED_USER", 
                "Admin", 
                "User: " + u.getEmail()
            ));
            return ResponseEntity.ok(java.util.Map.of("message", "Status updated"));
        }
        return ResponseEntity.badRequest().body(java.util.Map.of("error", "User not found"));
    }

    // NEW: Profile and Password endpoints
    @PutMapping("/update-profile/{id}")
    public ResponseEntity<?> updateProfile(@PathVariable("id") Long id, @RequestBody User updatedUser) {
        Optional<User> user = userRepository.findById(id);
        if (user.isPresent()) {
            User u = user.get();
            u.setName(updatedUser.getName());
            u.setEmail(updatedUser.getEmail());
            userRepository.save(u);
            return ResponseEntity.ok("Profile updated");
        }
        return ResponseEntity.badRequest().body("User not found");
    }

    @PutMapping("/change-password/{id}")
    public ResponseEntity<?> changePassword(@PathVariable("id") Long id, @RequestBody User passwordRequest) {
        Optional<User> user = userRepository.findById(id);
        if (user.isPresent()) {
            User u = user.get();
            u.setPasswordHash(passwordRequest.getPasswordHash());
            userRepository.save(u);
            return ResponseEntity.ok("Password updated");
        }
        return ResponseEntity.badRequest().body("User not found");
    }
}