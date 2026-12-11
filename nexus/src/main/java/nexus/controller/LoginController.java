package nexus.controller;

import nexus.model.AuditLog;
import nexus.model.User;
import nexus.repository.AuditLogRepository;
import nexus.repository.UserRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost:4200")
public class LoginController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    private Map<String, Object> safeUserResponse(User user) {
        Map<String, Object> response = new HashMap<>();
        response.put("id", user.getId());
        response.put("name", user.getName());
        response.put("email", user.getEmail());
        response.put("role", user.getRole() == null ? null : user.getRole().toString());
        response.put("active", user.isActive());
        response.put("approved", user.isApproved());
        return response;
    }

    private boolean isBcryptHash(String password) {
        return password != null &&
                (password.startsWith("$2a$") ||
                 password.startsWith("$2b$") ||
                 password.startsWith("$2y$"));
    }

        @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody User loginRequest) {
        Optional<User> userOptional = userRepository.findByEmail(loginRequest.getEmail());

        if (userOptional.isEmpty()) {
            return ResponseEntity.status(401).body("Invalid email or password");
        }

        User user = userOptional.get();
        
        // --- PLAIN TEXT LOGIN (NO BCRYPT) ---
        // This checks if the password typed matches the password in the DB exactly.
        if (loginRequest.getPasswordHash() == null || 
            !loginRequest.getPasswordHash().equals(user.getPasswordHash())) {
            return ResponseEntity.status(401).body("Invalid email or password");
        }

        if (!user.isActive()) {
            return ResponseEntity.status(403).body("Account has been deactivated. Contact Admin.");
        }

        if (!user.isApproved() && (user.getRole() == null || !user.getRole().toString().equals("ADMIN"))) {
            return ResponseEntity.status(403).body("Account pending Admin approval.");
        }

        return ResponseEntity.ok(safeUserResponse(user));
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody User newUser) {
        if (newUser.getEmail() == null || newUser.getPasswordHash() == null ||
                newUser.getPasswordHash().isBlank() || newUser.getRole() == null) {
            return ResponseEntity.badRequest().body("Name, email, password and role are required");
        }

        // SECURITY: Prevent public registration as ADMIN
        if ("ADMIN".equalsIgnoreCase(newUser.getRole().toString())) {
            return ResponseEntity.status(403).body("Cannot register as ADMIN.");
        }

        if (userRepository.findByEmail(newUser.getEmail()).isPresent()) {
            return ResponseEntity.badRequest().body("Email already in use");
        }

        newUser.setPasswordHash(passwordEncoder.encode(newUser.getPasswordHash()));
        newUser.setApproved(newUser.getRole().toString().equals("ADMIN"));
        newUser.setActive(true);

        User savedUser = userRepository.save(newUser);
        return ResponseEntity.ok(safeUserResponse(savedUser));
    }

    @GetMapping("/users")
    public ResponseEntity<?> getAllUsers() {
        List<Map<String, Object>> users = userRepository.findAll()
                .stream()
                .map(this::safeUserResponse)
                .collect(Collectors.toList());
        return ResponseEntity.ok(users);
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
            map.put("role", u.getRole() == null ? null : u.getRole().toString());
            response.add(map);
        }
        return ResponseEntity.ok(response);
    }

        @PostMapping("/approve/{id}")
    public ResponseEntity<?> approveUser(
            @PathVariable("id") Long id,
            @RequestHeader(value = "X-User-Role", required = false) String userRole) {
        if (userRole == null || !userRole.equalsIgnoreCase("ADMIN")) {
            return ResponseEntity.status(403).body("Access Denied. Admin only.");
        }
        Optional<User> user = userRepository.findById(id);
        if (user.isPresent()) {
            user.get().setApproved(true);
            userRepository.save(user.get());
            auditLogRepository.save(new AuditLog("APPROVED_USER", "Admin", "Approved user: " + user.get().getEmail()));
            return ResponseEntity.ok(Map.of("message", "User approved successfully"));
        }
        return ResponseEntity.badRequest().body(Map.of("error", "User not found"));
    }

        @PutMapping("/toggle-status/{id}")
    public ResponseEntity<?> toggleUserStatus(
            @PathVariable("id") Long id,
            @RequestHeader(value = "X-User-Role", required = false) String userRole) {
        if (userRole == null || !userRole.equalsIgnoreCase("ADMIN")) {
            return ResponseEntity.status(403).body("Access Denied. Admin only.");
        }
        Optional<User> user = userRepository.findById(id);
        if (user.isPresent()) {
            User u = user.get();
            u.setActive(!u.isActive());
            userRepository.save(u);
            auditLogRepository.save(new AuditLog(u.isActive() ? "ACTIVATED_USER" : "DEACTIVATED_USER", "Admin", "User: " + u.getEmail()));
            return ResponseEntity.ok(Map.of("message", "Status updated"));
        }
        return ResponseEntity.badRequest().body(Map.of("error", "User not found"));
    }

    @PutMapping("/update-profile/{id}")
    public ResponseEntity<?> updateProfile(@PathVariable("id") Long id, @RequestBody Map<String, String> profileRequest) {
        Optional<User> user = userRepository.findById(id);
        if (user.isPresent()) {
            User u = user.get();
            String newName = profileRequest.get("name");
            String newEmail = profileRequest.get("email");

            if (newName != null && !newName.isBlank()) u.setName(newName);
            if (newEmail != null && !newEmail.isBlank()) u.setEmail(newEmail);

            userRepository.save(u);
            return ResponseEntity.ok("Profile updated");
        }
        return ResponseEntity.badRequest().body("User not found");
    }

    @PutMapping("/change-password/{id}")
    public ResponseEntity<?> changePassword(@PathVariable("id") Long id, @RequestBody Map<String, String> passwordRequest) {
        Optional<User> user = userRepository.findById(id);
        if (user.isPresent()) {
            String currentPassword = passwordRequest.get("currentPassword");
            String newPassword = passwordRequest.get("newPassword");

            if (currentPassword == null || newPassword == null || newPassword.isBlank()) {
                return ResponseEntity.badRequest().body("Current and new password are required");
            }

            User u = user.get();
            // SECURITY: Verify current password before changing
            if (!passwordEncoder.matches(currentPassword, u.getPasswordHash())) {
                return ResponseEntity.status(401).body("Incorrect current password");
            }

            u.setPasswordHash(passwordEncoder.encode(newPassword));
            userRepository.save(u);
            return ResponseEntity.ok("Password updated");
        }
        return ResponseEntity.badRequest().body("User not found");
    }

        @GetMapping("/audit-logs")
    public ResponseEntity<?> getAuditLogs(
            @RequestHeader(value = "X-User-Role", required = false) String userRole) {
        if (userRole == null || !userRole.equalsIgnoreCase("ADMIN")) {
            return ResponseEntity.status(403).body("Access Denied. Admin only.");
        }
        return ResponseEntity.ok(auditLogRepository.findAll());
    }
}