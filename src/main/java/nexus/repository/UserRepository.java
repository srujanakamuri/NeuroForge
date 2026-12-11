package nexus.repository;

import nexus.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    
    // Explicitly map to the database column 'is_approved'
    @Query(value = "SELECT * FROM users WHERE is_approved = false", nativeQuery = true)
    List<User> findByIsApprovedFalse();
}