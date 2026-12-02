package com.laaccion.autopub;

import com.laaccion.common.error.BadRequestException;
import com.laaccion.common.error.ConflictException;
import com.laaccion.security.AppUserPrincipal;
import com.laaccion.user.User;
import com.laaccion.user.UserRepository;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

/**
 * Recorre el repo de redacción y publica las carpetas nuevas, una a una y de la más antigua a la más
 * reciente. Reglas:
 * <ul>
 *   <li>Lo ya publicado no se vuelve a tocar nunca (aunque cambie en el repo).</li>
 *   <li>Lo rechazado no se reintenta hasta que cambie su contenido.</li>
 *   <li>Como mucho una publicación cada {@code minHoursBetween} horas, por si algo entra en bucle.</li>
 *   <li>Si GitHub no responde, no se rechaza nada: se vuelve a intentar en la siguiente vuelta.</li>
 * </ul>
 */
@Service
public class AutoPublishService {

    static final String ARTICLE_FILE = "articulo.json";

    private static final Logger log = LoggerFactory.getLogger(AutoPublishService.class);

    private final AutoPublishProperties properties;
    private final GithubRepoClient github;
    private final PackagePublisher publisher;
    private final AutoPublicationRepository autoPublicationRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public AutoPublishService(AutoPublishProperties properties, GithubRepoClient github, PackagePublisher publisher,
            AutoPublicationRepository autoPublicationRepository, UserRepository userRepository, Clock clock) {
        this.properties = properties;
        this.github = github;
        this.publisher = publisher;
        this.autoPublicationRepository = autoPublicationRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    /** Una vuelta completa. Devuelve cuántos artículos ha publicado. */
    public int runOnce() {
        if (!properties.active()) {
            return 0;
        }
        Optional<User> author = userRepository.findByEmail(properties.authorEmail());
        if (author.isEmpty() || !author.get().isEnabled()) {
            log.warn("Publicador automático: la cuenta {} no existe o está desactivada; no se publica nada.",
                    properties.authorEmail());
            return 0;
        }
        AppUserPrincipal bot = AppUserPrincipal.from(author.get());

        List<GithubRepoClient.Entry> folders = github.list(properties.folder()).stream()
                .filter(GithubRepoClient.Entry::isDir)
                .filter(e -> !e.name().startsWith("_") && !e.name().startsWith("."))
                .sorted(Comparator.comparing(GithubRepoClient.Entry::name))
                .toList();

        int published = 0;
        for (GithubRepoClient.Entry folder : folders) {
            Optional<AutoPublication> previous = autoPublicationRepository.findBySourcePath(folder.path());
            if (previous.isPresent()) {
                AutoPublication p = previous.get();
                if (AutoPublication.PUBLISHED.equals(p.getStatus())) {
                    continue;
                }
                if (AutoPublication.REJECTED.equals(p.getStatus()) && folder.sha().equals(p.getSourceSha())) {
                    continue;
                }
            }
            if (publishedRecently()) {
                log.info("Publicador automático: {} espera; ya se publicó algo hace menos de {} h.", folder.path(),
                        properties.minHoursBetween());
                break;
            }
            try {
                Long id = process(folder, bot);
                published++;
                log.info("Publicador automático: publicado {} (artículo {}).", folder.path(), id);
            } catch (InvalidPackageException | BadRequestException | ConflictException ex) {
                publisher.reject(folder.path(), folder.sha(), ex.getMessage());
                log.warn("Publicador automático: rechazado {}: {}", folder.path(), ex.getMessage());
            }
        }
        return published;
    }

    private Long process(GithubRepoClient.Entry folder, AppUserPrincipal bot) {
        List<GithubRepoClient.Entry> files = github.list(folder.path());
        GithubRepoClient.Entry json = files.stream()
                .filter(f -> ARTICLE_FILE.equals(f.name()))
                .findFirst()
                .orElseThrow(() -> new InvalidPackageException("Falta " + ARTICLE_FILE + " en la carpeta."));
        ArticlePackage pkg = ArticlePackage.parse(new String(github.read(json.path()), StandardCharsets.UTF_8),
                properties.sections());
        GithubRepoClient.Entry imageEntry = files.stream()
                .filter(f -> pkg.imageFile().equals(f.name()))
                .findFirst()
                .orElseThrow(() -> new InvalidPackageException("No está la imagen " + pkg.imageFile() + " en la carpeta."));
        byte[] image = github.read(imageEntry.path());

        // El artículo, la imagen y la auditoría quedan a nombre de la cuenta de la redacción.
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(UsernamePasswordAuthenticationToken.authenticated(bot, null, bot.getAuthorities()));
        SecurityContextHolder.setContext(context);
        try {
            return publisher.publish(folder.path(), folder.sha(), pkg, image, bot);
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    private boolean publishedRecently() {
        return autoPublicationRepository.existsByStatusAndUpdatedAtAfter(AutoPublication.PUBLISHED,
                clock.instant().minus(Duration.ofHours(properties.minHoursBetween())));
    }
}
