package com.laaccion.autopub;

import static com.laaccion.autopub.AutoPublishTestData.SECTIONS;
import static com.laaccion.autopub.AutoPublishTestData.body;
import static com.laaccion.autopub.AutoPublishTestData.json;
import static com.laaccion.autopub.AutoPublishTestData.twoSources;
import static com.laaccion.autopub.AutoPublishTestData.valid;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;

class ArticlePackageTest {

    @Test
    void unPaqueteCorrectoSeLeeEntero() {
        ArticlePackage pkg = ArticlePackage.parse(valid("quien-se-sienta"), SECTIONS);
        assertThat(pkg.slug()).isEqualTo("quien-se-sienta");
        assertThat(pkg.section()).isEqualTo("la-accion");
        assertThat(pkg.tags()).containsExactly("representación", "sistema electoral");
        assertThat(pkg.sources()).hasSize(2);
        assertThat(pkg.imageFile()).isEqualTo("imagen.png");
        assertThat(pkg.bodyHtml()).startsWith("<p>La representación");
    }

    @Test
    void laFotoTraeAutorLicenciaYEnlaceYVanSiempreJuntos() {
        assertThat(ArticlePackage.parse(valid("a-b-c"), SECTIONS).imageCredit()).isNull();

        ArticlePackage pkg = ArticlePackage.parse(withCredit("Ana López, CC BY-SA 4.0, Wikimedia Commons",
                "https://commons.wikimedia.org/wiki/File:Congreso.jpg"), SECTIONS);
        assertThat(pkg.imageCredit()).isEqualTo("Ana López, CC BY-SA 4.0, Wikimedia Commons");
        assertThat(pkg.imageCreditUrl()).isEqualTo("https://commons.wikimedia.org/wiki/File:Congreso.jpg");

        assertThatThrownBy(() -> ArticlePackage.parse(withCredit("Ana López, CC BY-SA 4.0", ""), SECTIONS))
                .isInstanceOf(InvalidPackageException.class).hasMessageContaining("juntos");
        assertThatThrownBy(() -> ArticlePackage.parse(withCredit("", "https://commons.wikimedia.org/"), SECTIONS))
                .isInstanceOf(InvalidPackageException.class).hasMessageContaining("juntos");
        assertThatThrownBy(() -> ArticlePackage.parse(withCredit("Ana López", "http://commons.wikimedia.org/"), SECTIONS))
                .isInstanceOf(InvalidPackageException.class).hasMessageContaining("https");
    }

    private static String withCredit(String credit, String url) {
        return valid("a-b-c").replace("\"fuentes\":", "\"imagenCredito\": \"" + credit
                + "\", \"imagenCreditoUrl\": \"" + url + "\", \"fuentes\":");
    }

    @Test
    void sinVerificacionAprobadaNoSePublica() {
        assertThatThrownBy(() -> ArticlePackage.parse(json("a-b-c", "la-accion", "pendiente", body(), twoSources()),
                SECTIONS)).isInstanceOf(InvalidPackageException.class).hasMessageContaining("verificación");
    }

    @Test
    void soloSeccionesPermitidas() {
        assertThatThrownBy(() -> ArticlePackage.parse(json("a-b-c", "la-comunidad", "aprobado", body(), twoSources()),
                SECTIONS)).isInstanceOf(InvalidPackageException.class).hasMessageContaining("no está permitida");
    }

    @Test
    void unCuerpoCortoSeRechaza() {
        assertThatThrownBy(() -> ArticlePackage.parse(json("a-b-c", "la-accion", "aprobado", "<p>Corto.</p>",
                twoSources()), SECTIONS)).isInstanceOf(InvalidPackageException.class).hasMessageContaining("corto");
    }

    @Test
    void laAccionNecesitaDosFuentesYLaAsociacionUna() {
        String one = "[{\"titulo\": \"BOE\", \"url\": \"https://www.boe.es/\"}]";
        assertThatThrownBy(() -> ArticlePackage.parse(json("a-b-c", "la-accion", "aprobado", body(), one), SECTIONS))
                .isInstanceOf(InvalidPackageException.class).hasMessageContaining("2 fuentes");
        assertThat(ArticlePackage.parse(json("a-b-c", "la-asociacion", "aprobado", body(), one), SECTIONS).sources())
                .hasSize(1);
    }

    @Test
    void lasFuentesTienenQueSerHttps() {
        String bad = "[{\"titulo\": \"A\", \"url\": \"http://www.boe.es/\"}, {\"titulo\": \"B\", \"url\": \"https://x.es/\"}]";
        assertThatThrownBy(() -> ArticlePackage.parse(json("a-b-c", "la-accion", "aprobado", body(), bad), SECTIONS))
                .isInstanceOf(InvalidPackageException.class).hasMessageContaining("https");
        assertThat(ArticlePackage.isHttpsUrl("javascript:alert(1)")).isFalse();
        assertThat(ArticlePackage.isHttpsUrl("https://localhost/")).isFalse();
    }

    @Test
    void elCuerpoNoTraeSuPropiaSeccionDeFuentes() {
        String withSources = body() + "<h2>Fuentes</h2><ul><li>x</li></ul>";
        assertThatThrownBy(() -> ArticlePackage.parse(json("a-b-c", "la-accion", "aprobado", withSources, twoSources()),
                SECTIONS)).isInstanceOf(InvalidPackageException.class).hasMessageContaining("fuentes");
    }

    @Test
    void slugEImagenConFormatoSeguro() {
        assertThatThrownBy(() -> ArticlePackage.parse(valid("Con Mayusculas"), SECTIONS))
                .isInstanceOf(InvalidPackageException.class).hasMessageContaining("slug");
        String badImage = valid("a-b-c").replace("\"imagen.png\"", "\"../secreto.png\"");
        assertThatThrownBy(() -> ArticlePackage.parse(badImage, SECTIONS))
                .isInstanceOf(InvalidPackageException.class).hasMessageContaining("imagen");
    }

    @Test
    void versionDesconocidaOJsonRotoSeRechazan() {
        assertThatThrownBy(() -> ArticlePackage.parse(valid("a-b-c").replace("\"version\": 1", "\"version\": 2"),
                SECTIONS)).isInstanceOf(InvalidPackageException.class).hasMessageContaining("version");
        assertThatThrownBy(() -> ArticlePackage.parse("{roto", SECTIONS)).isInstanceOf(InvalidPackageException.class);
    }

    @Test
    void elHtmlFinalLlevaElAvisoArribaYLasFuentesEscapadasAbajo() {
        ArticlePackage pkg = ArticlePackage.parse(valid("a-b-c"), SECTIONS);
        ArticlePackage withTrickySource = new ArticlePackage(pkg.title(), pkg.slug(), pkg.dek(), pkg.summary(),
                pkg.section(), pkg.tags(), pkg.bodyHtml(), pkg.imageFile(), pkg.imageAlt(), null, null,
                List.of(new ArticlePackage.Source("A <b>\"raro\"</b>", "https://x.es/?a=1&b=\"2\"")));
        String html = PackagePublisher.composeHtml(withTrickySource, "Aviso de IA.");
        assertThat(html).startsWith("<p><em>Aviso de IA.</em></p>");
        assertThat(html).contains("<h2>Fuentes</h2>");
        assertThat(html).contains("A &lt;b&gt;&quot;raro&quot;&lt;/b&gt;");
        assertThat(html).contains("href=\"https://x.es/?a=1&amp;b=&quot;2&quot;\"");
    }
}
