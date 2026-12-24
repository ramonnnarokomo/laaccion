package com.laaccion.tag;

import com.laaccion.article.ArticleStatus;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TagRepository extends JpaRepository<Tag, Long> {

    Optional<Tag> findBySlug(String slug);

    /** Etiquetas con algún artículo ya visible: las de un borrador adelantarían de qué va. */
    @Query("select t from Tag t where t.id in (select x.id from Article a join a.tags x "
            + "where a.status = :published and a.publishedAt <= :now)")
    Page<Tag> findVisible(@Param("published") ArticleStatus published, @Param("now") Instant now, Pageable pageable);
}
