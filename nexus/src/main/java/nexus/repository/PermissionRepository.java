package nexus.repository;

import nexus.model.Permission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface PermissionRepository extends JpaRepository<Permission, Long> {
    List<Permission> findByRole(String role);
    Optional<Permission> findByRoleAndPermissionName(String role, String permissionName);
}