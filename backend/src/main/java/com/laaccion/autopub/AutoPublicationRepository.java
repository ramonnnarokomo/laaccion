package com.laaccion.autopub;

import java.time.Instant;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AutoPublicationRepository extends JpaRepository<AutoPublication, Long> {

    Optional<AutoPublication> findBySourcePath(String sourcePath);

    /** ¿Se ha publicado algo automáticamente después de {@code since}? (freno de una al día) */
    boolean existsByStatusAndUpdatedAtAfter(String status, Instant since);
}
