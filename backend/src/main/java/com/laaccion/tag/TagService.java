package com.laaccion.tag;

import com.laaccion.article.ArticleStatus;
import com.laaccion.common.PageResponse;
import com.laaccion.common.SlugGenerator;
import com.laaccion.common.error.NotFoundException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TagService {

    /** Cuánto cuenta como «ahora» para saber de qué se está escribiendo. */
    private static final Duration TRENDING_WINDOW = Duration.ofDays(60);

    private final TagRepository tagRepository;
    private final Clock clock;

    public TagService(TagRepository tagRepository, Clock clock) {
        this.tagRepository = tagRepository;
        this.clock = clock;
    }

    /** Parte pública: solo las etiquetas que ya se ven en algún artículo. */
    @Transactional(readOnly = true)
    public PageResponse<TagResponse> list(Pageable pageable) {
        return PageResponse.of(tagRepository.findVisible(ArticleStatus.PUBLISHED, clock.instant(), pageable),
                TagResponse::from);
    }

    /** Una etiqueta por su dirección: así la página de cada tema escribe su nombre con tildes. */
    @Transactional(readOnly = true)
    public TagResponse get(String slug) {
        return tagRepository.findVisibleBySlug(slug, ArticleStatus.PUBLISHED, clock.instant())
                .map(TagResponse::from)
                .orElseThrow(() -> new NotFoundException("Etiqueta no encontrada."));
    }

    /** De qué escribe el periódico últimamente: lo enseña el menú de la web. */
    @Transactional(readOnly = true)
    public List<TagResponse> trending(Pageable pageable) {
        Instant now = clock.instant();
        return tagRepository.findTrending(ArticleStatus.PUBLISHED, now, now.minus(TRENDING_WINDOW), pageable).stream()
                .map(TagResponse::from)
                .toList();
    }

    /** Devuelve las etiquetas con esos nombres, creando las que aún no existan. */
    @Transactional
    public Set<Tag> resolve(List<String> names) {
        Map<String, String> nameBySlug = new LinkedHashMap<>();
        if (names != null) {
            for (String raw : names) {
                String name = raw == null ? "" : raw.trim().replaceAll("\\s+", " ");
                String slug = SlugGenerator.slugify(name);
                if (!slug.isEmpty()) {
                    nameBySlug.putIfAbsent(slug, name);
                }
            }
        }
        Set<Tag> tags = new LinkedHashSet<>();
        nameBySlug.forEach((slug, name) ->
                tags.add(tagRepository.findBySlug(slug).orElseGet(() -> tagRepository.save(new Tag(name, slug)))));
        return tags;
    }
}
