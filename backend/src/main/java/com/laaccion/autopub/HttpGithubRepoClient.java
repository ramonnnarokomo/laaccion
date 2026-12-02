package com.laaccion.autopub;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

/**
 * Cliente de la API de contenidos de GitHub ({@code GET /repos/{repo}/contents/{path}}) con un token
 * de solo lectura. El token nunca se escribe en los logs.
 */
@Component
class HttpGithubRepoClient implements GithubRepoClient {

    private static final String API = "https://api.github.com";
    private static final ParameterizedTypeReference<List<Map<String, Object>>> LIST_TYPE =
            new ParameterizedTypeReference<>() {
            };
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() {
            };

    private final AutoPublishProperties properties;
    private final RestClient restClient;

    HttpGithubRepoClient(AutoPublishProperties properties) {
        this.properties = properties;
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        requestFactory.setReadTimeout(Duration.ofSeconds(30));
        this.restClient = RestClient.builder().requestFactory(requestFactory).build();
    }

    @Override
    public List<Entry> list(String path) {
        List<Map<String, Object>> raw;
        try {
            raw = restClient.get()
                    .uri(contentsUrl(path))
                    .headers(h -> {
                        h.setBearerAuth(properties.githubToken());
                        h.set("Accept", "application/vnd.github+json");
                        h.set("X-GitHub-Api-Version", "2022-11-28");
                        h.set("User-Agent", "laaccion-autopub");
                    })
                    .retrieve()
                    .body(LIST_TYPE);
        } catch (HttpClientErrorException.NotFound ex) {
            return List.of();
        }
        List<Entry> entries = new ArrayList<>();
        if (raw != null) {
            for (Map<String, Object> item : raw) {
                entries.add(new Entry(string(item.get("name")), string(item.get("path")), string(item.get("sha")),
                        string(item.get("type")), item.get("size") instanceof Number n ? n.longValue() : 0L));
            }
        }
        return entries;
    }

    @Override
    public byte[] read(String path) {
        Map<String, Object> file = restClient.get()
                .uri(contentsUrl(path))
                .headers(h -> {
                    h.setBearerAuth(properties.githubToken());
                    h.set("Accept", "application/vnd.github+json");
                    h.set("X-GitHub-Api-Version", "2022-11-28");
                    h.set("User-Agent", "laaccion-autopub");
                })
                .retrieve()
                .body(MAP_TYPE);
        if (file == null || !"base64".equals(file.get("encoding")) || !(file.get("content") instanceof String content)
                || content.isEmpty()) {
            throw new InvalidPackageException("No se ha podido leer " + path + " (¿pesa más de 1 MB?).");
        }
        return Base64.getMimeDecoder().decode(content);
    }

    /** URL ya codificada: se pasa como {@link URI} para que RestClient no la vuelva a codificar. */
    private URI contentsUrl(String path) {
        StringBuilder encoded = new StringBuilder();
        for (String part : path.split("/")) {
            if (part.isEmpty()) {
                continue;
            }
            if (!encoded.isEmpty()) {
                encoded.append('/');
            }
            encoded.append(URLEncoder.encode(part, StandardCharsets.UTF_8).replace("+", "%20"));
        }
        return URI.create(API + "/repos/" + properties.repo() + "/contents/" + encoded + "?ref="
                + URLEncoder.encode(properties.branch(), StandardCharsets.UTF_8));
    }

    private static String string(Object value) {
        return value == null ? "" : value.toString();
    }
}
