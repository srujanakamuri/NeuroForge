package nexus.controller;

import nexus.model.Permission;
import nexus.repository.PermissionRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/permissions")
@CrossOrigin(origins = "http://localhost:4200")
public class PermissionController {

    @Autowired
    private PermissionRepository permissionRepository;

    @GetMapping("/{role}")
    public ResponseEntity<?> getPermissionsForRole(@PathVariable String role) {
        List<Permission> permissions = permissionRepository.findByRole(role.toUpperCase());
        return ResponseEntity.ok(permissions);
    }

    @PostMapping("/toggle")
    public ResponseEntity<?> togglePermission(@RequestBody Permission request) {
        Optional<Permission> existing = permissionRepository.findByRoleAndPermissionName(
            request.getRole().toUpperCase(), request.getPermissionName()
        );

        if (existing.isPresent()) {
            Permission p = existing.get();
            p.setAllowed(request.isAllowed());
            permissionRepository.save(p);
        } else {
            request.setRole(request.getRole().toUpperCase());
            permissionRepository.save(request);
        }
        return ResponseEntity.ok("Permission updated");
    }
}