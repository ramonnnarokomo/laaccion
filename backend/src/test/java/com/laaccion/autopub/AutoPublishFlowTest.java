package com.laaccion.autopub;

import static com.laaccion.autopub.AutoPublishTestData.body;
import static com.laaccion.autopub.AutoPublishTestData.json;
import static com.laaccion.autopub.AutoPublishTestData.twoSources;
import static com.laaccion.autopub.AutoPublishTestData.valid;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.laaccion.support.IntegrationTestBase;
import com.laaccion.user.Role;
import com.laaccion.user.User;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@TestPropertySource(properties = {
        "app.autopub.enabled=true",
        "app.autopub.github-token=token-de-prueba",
        "app.autopub.repo=prueba/redaccion",
        // Que el job programado no se cuele en mitad de los tests: aquí se llama a mano.
        "app.autopub.initial-delay=PT10000H"})
class AutoPublishFlowTest extends IntegrationTestBase {

    @MockitoBean
    private GithubRepoClient github;

    @Autowired
    private AutoPublishService service;

    private User bot;

    @BeforeEach
    void setUp() {
        bot = createUser("laaccion@laaccion.com", Role.EDITOR);
    }

    @Test
    void publicaUnaVezConAvisoDeIaFirmaYFuentes() throws Exception {
        folder("2026-12-04-quien-se-sienta", "sha-1", valid("quien-se-sienta").replace("\"fuentes\":",
                "\"imagenCredito\": \"Ana López, CC BY-SA 4.0, Wikimedia Commons\", \"imagenCreditoUrl\": "
                        + "\"https://commons.wikimedia.org/wiki/File:Congreso.jpg\", \"fuentes\":"));
        given(github.list("articulos")).willReturn(List.of(dir("2026-12-04-quien-se-sienta", "sha-1")));

        assertThat(service.runOnce()).isEqualTo(1);

        Map<String, Object> row = jdbc.queryForMap("select a.byline, a.status, a.content_html, a.author_id, "
                + "a.featured_image_id, c.slug as section from article a join category c on c.id = a.category_id "
                + "where a.slug = 'quien-se-sienta'");
        assertThat(row.get("byline")).isEqualTo("LA ACCIÓN");
        assertThat(row.get("status")).isEqualTo("PUBLISHED");
        assertThat(row.get("section")).isEqualTo("la-accion");
        assertThat(((Number) row.get("author_id")).longValue()).isEqualTo(bot.getId());
        assertThat(row.get("featured_image_id")).isNotNull();
        String html = (String) row.get("content_html");
        assertThat(html).startsWith("<p><em>Este artículo lo ha elaborado con inteligencia artificial");
        assertThat(html).contains("<h2>Fuentes</h2>").contains("https://www.congreso.es/");

        mvc.perform(get("/api/v1/articles/quien-se-sienta"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.author").value("LA ACCIÓN"))
                .andExpect(jsonPath("$.imageCredit").value("Ana López, CC BY-SA 4.0, Wikimedia Commons"))
                .andExpect(jsonPath("$.imageCreditUrl").value("https://commons.wikimedia.org/wiki/File:Congreso.jpg"));

        // Segunda vuelta: ya está publicado, no se duplica ni se vuelve a leer.
        assertThat(service.runOnce()).isZero();
        assertThat(jdbc.queryForObject("select count(*) from article", Integer.class)).isEqualTo(1);
        verify(github, times(1)).read("articulos/2026-12-04-quien-se-sienta/articulo.json");
        assertThat(jdbc.queryForObject("select count(*) from audit_log where action = 'AUTOPUB_PUBLISHED' "
                + "and actor_id = ?", Integer.class, bot.getId())).isEqualTo(1);
    }

    @Test
    void loRechazadoNoSePublicaNiSeReintentaHastaQueCambie() throws Exception {
        String pending = json("sin-verificar", "la-accion", "pendiente", body(), twoSources());
        folder("2026-12-04-sin-verificar", "sha-1", pending);
        given(github.list("articulos")).willReturn(List.of(dir("2026-12-04-sin-verificar", "sha-1")));

        assertThat(service.runOnce()).isZero();
        assertThat(service.runOnce()).isZero();
        assertThat(jdbc.queryForObject("select count(*) from article", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("select status from auto_publication", String.class)).isEqualTo("REJECTED");
        verify(github, times(1)).read("articulos/2026-12-04-sin-verificar/articulo.json");

        // La tarea lo corrige: cambia el sha de la carpeta y se vuelve a intentar.
        folder("2026-12-04-sin-verificar", "sha-2", valid("sin-verificar"));
        given(github.list("articulos")).willReturn(List.of(dir("2026-12-04-sin-verificar", "sha-2")));
        assertThat(service.runOnce()).isEqualTo(1);
        assertThat(jdbc.queryForObject("select status from auto_publication", String.class)).isEqualTo("PUBLISHED");
    }

    @Test
    void comoMuchoUnaPublicacionCadaDieciochoHoras() throws Exception {
        folder("2026-12-04-uno", "sha-a", valid("articulo-uno"));
        folder("2026-12-05-dos", "sha-b", valid("articulo-dos"));
        given(github.list("articulos")).willReturn(List.of(dir("2026-12-05-dos", "sha-b"), dir("2026-12-04-uno", "sha-a")));

        assertThat(service.runOnce()).isEqualTo(1);
        assertThat(service.runOnce()).isZero();
        // Sale el más antiguo; el otro espera a la siguiente ventana.
        assertThat(jdbc.queryForList("select slug from article", String.class)).containsExactly("articulo-uno");
    }

    @Test
    void nuncaPisaUnArticuloExistente() throws Exception {
        folder("2026-12-04-uno", "sha-a", valid("articulo-uno"));
        folder("2026-12-06-repetido", "sha-c", valid("articulo-uno"));
        given(github.list("articulos")).willReturn(List.of(dir("2026-12-04-uno", "sha-a")));
        assertThat(service.runOnce()).isEqualTo(1);

        jdbc.update("update auto_publication set updated_at = updated_at - interval '2 days'");
        given(github.list("articulos")).willReturn(List.of(dir("2026-12-04-uno", "sha-a"), dir("2026-12-06-repetido", "sha-c")));
        assertThat(service.runOnce()).isZero();
        assertThat(jdbc.queryForObject("select count(*) from article", Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select detail from auto_publication where source_path = ?", String.class,
                "articulos/2026-12-06-repetido")).contains("Ya existe");
    }

    @Test
    void sinLaCuentaDeLaRedaccionNoHaceNada() {
        jdbc.update("update app_user set enabled = false where id = ?", bot.getId());
        assertThat(service.runOnce()).isZero();
        verify(github, times(0)).list("articulos");
    }

    // ------------------------------------------------------------------------------------------

    private void folder(String name, String sha, String articleJson) throws Exception {
        String path = "articulos/" + name;
        given(github.list(path)).willReturn(List.of(
                new GithubRepoClient.Entry("articulo.json", path + "/articulo.json", sha + "-json", "file", 1),
                new GithubRepoClient.Entry("imagen.png", path + "/imagen.png", sha + "-img", "file", 1)));
        given(github.read(path + "/articulo.json")).willReturn(articleJson.getBytes(StandardCharsets.UTF_8));
        given(github.read(path + "/imagen.png")).willReturn(png());
    }

    private static GithubRepoClient.Entry dir(String name, String sha) {
        return new GithubRepoClient.Entry(name, "articulos/" + name, sha, "dir", 0);
    }

    private static byte[] png() throws Exception {
        BufferedImage image = new BufferedImage(4, 3, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }
}
