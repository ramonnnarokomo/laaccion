package com.laaccion.autopub;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Lo que el publicador automático ha hecho con cada carpeta del repo de redacción. */
@Entity
@Table(name = "auto_publication")
public class AutoPublication {

    public static final String PUBLISHED = "PUBLISHED";
    public static final String REJECTED = "REJECTED";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "source_path", nullable = false, length = 300)
    private String sourcePath;

    @Column(name = "source_sha", nullable = false, length = 64)
    private String sourceSha;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(name = "article_id")
    private Long articleId;

    @Column(length = 1000)
    private String detail;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected AutoPublication() {
    }

    public AutoPublication(String sourcePath, Instant now) {
        this.sourcePath = sourcePath;
        this.createdAt = now;
        this.updatedAt = now;
    }

    void markPublished(String sha, Long articleId, String detail, Instant now) {
        this.sourceSha = sha;
        this.status = PUBLISHED;
        this.articleId = articleId;
        this.detail = truncate(detail);
        this.updatedAt = now;
    }

    void markRejected(String sha, String reason, Instant now) {
        this.sourceSha = sha;
        this.status = REJECTED;
        this.articleId = null;
        this.detail = truncate(reason);
        this.updatedAt = now;
    }

    private static String truncate(String value) {
        return value != null && value.length() > 1000 ? value.substring(0, 1000) : value;
    }

    public Long getId() { return id; }
    public String getSourcePath() { return sourcePath; }
    public String getSourceSha() { return sourceSha; }
    public String getStatus() { return status; }
    public Long getArticleId() { return articleId; }
    public String getDetail() { return detail; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
