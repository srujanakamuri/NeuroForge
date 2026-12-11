
package nexus.repository;

import nexus.model.Project;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface ProjectRepository extends JpaRepository<Project, Long> {

    // Find projects where the user is a team member
    List<Project> findByTeamMembersId(Long userId);

    // Find projects managed by a particular user
    List<Project> findByManagerId(Long managerId);
}
