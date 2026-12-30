package com.laaccion.tag;

import com.laaccion.article.ArticleStatus;
import java.time.Instant;
import java.util.List;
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

    /** La etiqueta de esa dirección, si ya la lleva algún artículo publicado. */
    @Query("select t from Tag t where t.slug = :slug and t.id in (select x.id from Article a join a.tags x "
            + "where a.status = :published and a.publishedAt <= :now)")
    Optional<Tag> findVisibleBySlug(@Param("slug") String slug, @Param("published") ArticleStatus published,
            @Param("now") Instant now);

    /** Etiquetas visibles, primero las que salen en más artículos desde esa fecha; a igualdad, las más usadas siempre. */
    @Query("select t from Article a join a.tags t where a.status = :published and a.publishedAt <= :now "
            + "group by t order by sum(case when a.publishedAt >= :since then 1 else 0 end) desc, "
            + "count(a) desc, max(a.publishedAt) desc, t.name asc")
    List<Tag> findTrending(@Param("published") ArticleStatus published, @Param("now") Instant now,
            @Param("since") Instant since, Pageable pageable);
}
