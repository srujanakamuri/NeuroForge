package nexus.repository;

import nexus.model.BuildRecord;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface BuildRecordRepository extends JpaRepository<BuildRecord, Long> {
    List<BuildRecord> findAllByOrderByCreatedAtDesc();
}
