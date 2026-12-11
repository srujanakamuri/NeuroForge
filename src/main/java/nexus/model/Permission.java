package nexus.model;

import jakarta.persistence.*;

@Entity
@Table(name = "permissions")
public class Permission {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String role; // e.g., "DEVELOPER"
    private String permissionName; // e.g., "CREATE_PROJECT"
    private boolean isAllowed;

    public Permission() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getPermissionName() { return permissionName; }
    public void setPermissionName(String permissionName) { this.permissionName = permissionName; }
    public boolean isAllowed() { return isAllowed; }
    public void setAllowed(boolean allowed) { isAllowed = allowed; }
}