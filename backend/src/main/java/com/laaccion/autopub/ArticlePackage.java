package com.laaccion.autopub;

import java.math.BigDecimal;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Un artículo tal y como lo deja la tarea de redacción en {@code articulo.json}. {@link #parse}
 * valida todo antes de publicar: si algo no cuadra, el artículo se rechaza con el motivo y no sale.
 *
 * <pre>{@code
 * {
 *   "version": 1,
 *   "titulo": "...", "slug": "...", "entradilla": "...", "resumen": "...",
 *   "seccion": "la-accion",
 *   "etiquetas": ["..."],
 *   "cuerpoHtml": "<p>...</p>",
 *   "imagen": "imagen.webp", "imagenAlt": "...",
 *   "imagenCredito": "Autora, CC BY-SA 4.0, Wikimedia Commons", "imagenCreditoUrl": "https://...",
 *   "fuentes": [{"titulo": "...", "url": "https://..."}],
 *   "verificacion": {"estado": "aprobado", "notas": "..."}
 * }
 * }</pre>
 */
record ArticlePackage(String title, String slug, String dek, String summary, String section, List<String> tags,
                      String bodyHtml, String imageFile, String imageAlt, String imageCredit, String imageCreditUrl,
                      List<Source> sources) {

    record Source(String title, String url) {
    }

    static final int SUPPORTED_VERSION = 1;
    private static final Pattern SLUG = Pattern.compile("[a-z0-9]+(?:-[a-z0-9]+)*");
    private static final Pattern IMAGE_FILE = Pattern.compile("[A-Za-z0-9_-]+\\.(webp|png|jpe?g)");
    private static final Pattern FUENTES_HEADING = Pattern.compile("<h[1-6][^>]*>\\s*fuentes\\b",
            Pattern.CASE_INSENSITIVE);
    /** Un artículo de opinión o análisis tiene que tener cuerpo: unas 350 palabras como mínimo. */
    static final int MIN_BODY_TEXT_CHARS = 2000;
    static final int MAX_BODY_HTML_CHARS = 120_000;

    static ArticlePackage parse(String json, List<String> allowedSections) {
        Map<String, Object> root;
        try {
            root = MiniJson.parseObject(json);
        } catch (IllegalArgumentException ex) {
            throw new InvalidPackageException(ex.getMessage());
        }

        Object version = root.get("version");
        if (!(version instanceof BigDecimal declared) || declared.intValue() != SUPPORTED_VERSION) {
            throw new InvalidPackageException("\"version\" tiene que ser " + SUPPORTED_VERSION + ".");
        }

        String title = text(root, "titulo", 10, 200, true);
        String slug = text(root, "slug", 3, 160, true);
        if (!SLUG.matcher(slug).matches()) {
            throw new InvalidPackageException("\"slug\" solo admite minúsculas, números y guiones.");
        }
        String dek = text(root, "entradilla", 0, 300, false);
        String summary = text(root, "resumen", 40, 600, true);

        String section = text(root, "seccion", 1, 60, true).toLowerCase(Locale.ROOT);
        if (!allowedSections.contains(section)) {
            throw new InvalidPackageException("La sección \"" + section + "\" no está permitida. Permitidas: "
                    + String.join(", ", allowedSections) + ".");
        }

        List<String> tags = new ArrayList<>();
        Object rawTags = root.get("etiquetas");
        if (rawTags != null) {
            if (!(rawTags instanceof List<?> list) || list.size() > 6) {
                throw new InvalidPackageException("\"etiquetas\" tiene que ser una lista de 6 como mucho.");
            }
            for (Object tag : list) {
                if (!(tag instanceof String s) || s.isBlank() || s.length() > 40) {
                    throw new InvalidPackageException("Cada etiqueta tiene que ser un texto de 1 a 40 caracteres.");
                }
                tags.add(s.trim());
            }
        }

        String body = text(root, "cuerpoHtml", 1, MAX_BODY_HTML_CHARS, true);
        int visibleChars = body.replaceAll("<[^>]*>", " ").replaceAll("\\s+", " ").trim().length();
        if (visibleChars < MIN_BODY_TEXT_CHARS) {
            throw new InvalidPackageException("El cuerpo es demasiado corto (" + visibleChars + " caracteres; mínimo "
                    + MIN_BODY_TEXT_CHARS + ").");
        }

        if (FUENTES_HEADING.matcher(body).find()) {
            throw new InvalidPackageException("El cuerpo no debe traer su propia sección de fuentes: la pone el backend "
                    + "a partir de \"fuentes\".");
        }

        String imageFile = text(root, "imagen", 1, 80, true);
        if (!IMAGE_FILE.matcher(imageFile).matches()) {
            throw new InvalidPackageException("\"imagen\" tiene que ser un archivo .webp, .png o .jpg de la carpeta.");
        }
        String imageAlt = text(root, "imagenAlt", 10, 250, true);
        // Una foto de otro lleva siempre autor, licencia y enlace. Sin ninguno de los dos, la imagen es de la casa.
        String imageCredit = text(root, "imagenCredito", 3, 200, false);
        String imageCreditUrl = text(root, "imagenCreditoUrl", 12, 500, false);
        if ((imageCredit == null) != (imageCreditUrl == null)) {
            throw new InvalidPackageException("\"imagenCredito\" e \"imagenCreditoUrl\" van siempre juntos.");
        }
        if (imageCreditUrl != null && !isHttpsUrl(imageCreditUrl)) {
            throw new InvalidPackageException("\"imagenCreditoUrl\" no es una URL https válida.");
        }

        List<Source> sources = sources(root.get("fuentes"));
        int minSources = "la-accion".equals(section) ? 2 : 1;
        if (sources.size() < minSources) {
            throw new InvalidPackageException("Hacen falta al menos " + minSources + " fuentes con enlace en esta sección.");
        }

        Object verification = root.get("verificacion");
        if (!(verification instanceof Map<?, ?> check) || !"aprobado".equals(check.get("estado"))) {
            throw new InvalidPackageException("La verificación no está aprobada: no se publica.");
        }

        return new ArticlePackage(title, slug, dek, summary, section, List.copyOf(tags), body, imageFile, imageAlt,
                imageCredit, imageCreditUrl, List.copyOf(sources));
    }

    private static List<Source> sources(Object raw) {
        if (!(raw instanceof List<?> list) || list.size() > 25) {
            throw new InvalidPackageException("\"fuentes\" tiene que ser una lista (máximo 25).");
        }
        List<Source> out = new ArrayList<>();
        for (Object item : list) {
            if (!(item instanceof Map<?, ?> map)) {
                throw new InvalidPackageException("Cada fuente tiene que ser {\"titulo\": ..., \"url\": ...}.");
            }
            Object title = map.get("titulo");
            Object url = map.get("url");
            if (!(title instanceof String t) || t.isBlank() || t.length() > 200) {
                throw new InvalidPackageException("Cada fuente necesita un \"titulo\" de 1 a 200 caracteres.");
            }
            if (!(url instanceof String u) || !isHttpsUrl(u)) {
                throw new InvalidPackageException("La fuente \"" + t + "\" no tiene una URL https válida.");
            }
            out.add(new Source(t.trim(), u.trim()));
        }
        return out;
    }

    static boolean isHttpsUrl(String value) {
        if (value == null || value.length() > 500) {
            return false;
        }
        try {
            URI uri = new URI(value.trim());
            return "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && uri.getHost().contains(".");
        } catch (Exception ex) {
            return false;
        }
    }

    private static String text(Map<String, Object> root, String field, int min, int max, boolean required) {
        Object value = root.get(field);
        if (value == null || (value instanceof String blank && blank.isBlank())) {
            if (required) {
                throw new InvalidPackageException("Falta \"" + field + "\".");
            }
            return null;
        }
        if (!(value instanceof String s)) {
            throw new InvalidPackageException("\"" + field + "\" tiene que ser texto.");
        }
        String trimmed = s.trim();
        if (trimmed.length() < min || trimmed.length() > max) {
            throw new InvalidPackageException("\"" + field + "\" tiene que tener entre " + min + " y " + max
                    + " caracteres (tiene " + trimmed.length() + ").");
        }
        return trimmed;
    }
}
