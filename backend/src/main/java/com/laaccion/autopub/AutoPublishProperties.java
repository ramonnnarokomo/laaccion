package com.laaccion.autopub;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.StringUtils;

/**
 * Publicador automático de LA ACCIÓN (prefijo {@code app.autopub}). Una tarea programada escribe
 * artículos en un repo privado de GitHub; este backend los recoge y los publica con la cuenta
 * genérica de la redacción. Sin token o con {@code enabled=false} no hace nada.
 *
 * @param enabled         interruptor general
 * @param githubToken     token de GitHub de solo lectura sobre el repo (lo pone el dueño en Railway)
 * @param repo            {@code dueño/repo}
 * @param branch          rama de la que se lee
 * @param folder          carpeta del repo con un subdirectorio por artículo
 * @param authorEmail     cuenta del panel a cuyo nombre se publica (tiene que existir y estar activa)
 * @param byline          firma visible
 * @param sections        secciones en las que puede publicar (slugs)
 * @param aiNotice        aviso de IA que encabeza cada artículo (art. 50.4 del Reglamento de IA)
 * @param minHoursBetween horas mínimas entre dos publicaciones automáticas (freno ante un bucle)
 */
@ConfigurationProperties(prefix = "app.autopub")
public record AutoPublishProperties(
        boolean enabled,
        String githubToken,
        String repo,
        String branch,
        String folder,
        String authorEmail,
        String byline,
        List<String> sections,
        String aiNotice,
        int minHoursBetween) {

    static final String DEFAULT_NOTICE = "Este artículo lo ha elaborado con inteligencia artificial la redacción "
            + "automática de LA ACCIÓN, a partir de las fuentes que se citan al final. Los editores lo revisan "
            + "después de publicarlo.";

    public AutoPublishProperties {
        githubToken = StringUtils.hasText(githubToken) ? githubToken.trim() : null;
        repo = StringUtils.hasText(repo) ? repo.trim() : null;
        branch = StringUtils.hasText(branch) ? branch.trim() : "main";
        folder = StringUtils.hasText(folder) ? folder.trim().replaceAll("^/+|/+$", "") : "articulos";
        authorEmail = StringUtils.hasText(authorEmail) ? authorEmail.trim().toLowerCase() : "laaccion@laaccion.com";
        byline = StringUtils.hasText(byline) ? byline.trim() : "LA ACCIÓN";
        sections = sections == null || sections.isEmpty() ? List.of("la-accion", "la-asociacion") : List.copyOf(sections);
        aiNotice = StringUtils.hasText(aiNotice) ? aiNotice.trim() : DEFAULT_NOTICE;
        minHoursBetween = minHoursBetween > 0 ? minHoursBetween : 18;
    }

    /** Solo trabaja si está activado y tiene repo y token. */
    public boolean active() {
        return enabled && githubToken != null && repo != null && repo.matches("[\\w.-]+/[\\w.-]+");
    }
}
