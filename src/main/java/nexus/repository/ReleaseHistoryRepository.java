package nexus.repository;

import nexus.model.ReleaseHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface ReleaseHistoryRepository extends JpaRepository<ReleaseHistory, Long> {
}