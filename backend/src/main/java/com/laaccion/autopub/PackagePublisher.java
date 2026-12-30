package com.laaccion.autopub;

import com.laaccion.article.ArticleDtos.ArticleAdminResponse;
import com.laaccion.article.ArticleDtos.ArticleRequest;
import com.laaccion.article.ArticleRepository;
import com.laaccion.article.ArticleService;
import com.laaccion.article.ArticleStatus;
import com.laaccion.audit.AuditService;
import com.laaccion.category.Category;
import com.laaccion.category.CategoryRepository;
import com.laaccion.image.ImageResponse;
import com.laaccion.image.ImageService;
import com.laaccion.security.AppUserPrincipal;
import java.time.Clock;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

/** Publica un paquete ya validado (imagen + artículo + registro) en una sola transacción. */
@Service
public class PackagePublisher {

    private final ArticleService articleService;
    private final ImageService imageService;
    private final ArticleRepository articleRepository;
    private final CategoryRepository categoryRepository;
    private final AutoPublicationRepository autoPublicationRepository;
    private final AuditService auditService;
    private final AutoPublishProperties properties;
    private final Clock clock;

    PackagePublisher(ArticleService articleService, ImageService imageService, ArticleRepository articleRepository,
            CategoryRepository categoryRepository, AutoPublicationRepository autoPublicationRepository,
            AuditService auditService, AutoPublishProperties properties, Clock clock) {
        this.articleService = articleService;
        this.imageService = imageService;
        this.articleRepository = articleRepository;
        this.categoryRepository = categoryRepository;
        this.autoPublicationRepository = autoPublicationRepository;
        this.auditService = auditService;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional
    public Long publish(String path, String sha, ArticlePackage pkg, byte[] image, AppUserPrincipal author) {
        if (articleRepository.existsBySlug(pkg.slug())) {
            // Nunca se pisa ni se duplica un artículo existente.
            throw new InvalidPackageException("Ya existe un artículo con el slug \"" + pkg.slug() + "\".");
        }
        Category category = categoryRepository.findBySlug(pkg.section())
                .orElseThrow(() -> new InvalidPackageException("La sección \"" + pkg.section() + "\" no existe."));

        ImageResponse stored = imageService.store(image, author);
        ArticleRequest request = new ArticleRequest(pkg.title(), pkg.slug(), pkg.dek(), pkg.summary(),
                composeHtml(pkg, properties.aiNotice()), ArticleStatus.PUBLISHED, null, category.getId(), pkg.tags(),
                stored.id(), pkg.imageAlt(), pkg.imageCredit(), pkg.imageCreditUrl(), properties.byline(), false);
        ArticleAdminResponse created = articleService.create(request, author);

        Instant now = clock.instant();
        AutoPublication record = autoPublicationRepository.findBySourcePath(path)
                .orElseGet(() -> new AutoPublication(path, now));
        record.markPublished(sha, created.id(), pkg.title(), now);
        autoPublicationRepository.save(record);
        auditService.record("AUTOPUB_PUBLISHED", "article", created.id(), path);
        return created.id();
    }

    /** Se guarda aunque falle la transacción del intento, para no reintentarlo hasta que cambie. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void reject(String path, String sha, String reason) {
        Instant now = clock.instant();
        AutoPublication record = autoPublicationRepository.findBySourcePath(path)
                .orElseGet(() -> new AutoPublication(path, now));
        record.markRejected(sha, reason, now);
        autoPublicationRepository.save(record);
        auditService.record("AUTOPUB_REJECTED", "auto_publication", record.getId(), path + ": " + reason);
    }

    /**
     * Cuerpo final: aviso de IA arriba (visible y claro), el texto del paquete y la lista de fuentes
     * enlazadas al final. El conjunto pasa después por el saneador de HTML de siempre.
     */
    static String composeHtml(ArticlePackage pkg, String aiNotice) {
        StringBuilder html = new StringBuilder();
        html.append("<p><em>").append(escape(aiNotice)).append("</em></p>\n");
        html.append(pkg.bodyHtml().trim()).append('\n');
        html.append("<h2>Fuentes</h2>\n<ul>\n");
        for (ArticlePackage.Source source : pkg.sources()) {
            html.append("<li><a href=\"").append(escape(source.url())).append("\">")
                    .append(escape(source.title())).append("</a></li>\n");
        }
        html.append("</ul>");
        return html.toString();
    }

    private static String escape(String value) {
        return HtmlUtils.htmlEscape(value, "UTF-8");
    }
}
