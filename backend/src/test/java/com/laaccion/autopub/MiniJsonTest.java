package com.laaccion.autopub;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class MiniJsonTest {

    @Test
    void leeObjetosListasYTodosLosTipos() {
        Map<String, Object> map = MiniJson.parseObject("""
                {"texto": "hola", "n": 1, "d": -2.5e1, "si": true, "no": false, "nada": null,
                 "lista": [1, "dos", {"tres": 3}], "vacio": {}, "vacia": []}""");
        assertThat(map).containsEntry("texto", "hola").containsEntry("si", true).containsEntry("no", false)
                .containsEntry("nada", null);
        assertThat(map.get("n")).isEqualTo(new BigDecimal("1"));
        assertThat(((BigDecimal) map.get("d")).doubleValue()).isEqualTo(-25.0);
        assertThat((List<?>) map.get("lista")).hasSize(3);
        assertThat((Map<?, ?>) map.get("vacio")).isEmpty();
    }

    @Test
    void deshaceLosEscapesComoElHtmlDeUnArticulo() {
        Map<String, Object> map = MiniJson.parseObject(
                "{\"html\": \"<p class=\\\"a\\\">Línea\\nNueva \\u00e9\\u00f1 \\/ \\\\</p>\"}");
        assertThat(map.get("html")).isEqualTo("<p class=\"a\">Línea\nNueva éñ / \\</p>");
    }

    @Test
    void aceptaLaMarcaBomYEspaciosAlrededor() {
        assertThat(MiniJson.parseObject("\uFEFF  {\"a\": \"b\"}  \n")).containsEntry("a", "b");
    }

    @Test
    void rechazaJsonMalFormado() {
        for (String bad : List.of("", "{", "{\"a\": }", "{\"a\": 1,}", "{\"a\": 1} x", "{a: 1}", "[1, 2",
                "{\"a\": \"sin cerrar}", "{\"a\": \"salto\nreal\"}", "{\"a\": 1, \"a\": 2}", "{\"a\": tru}")) {
            assertThatThrownBy(() -> MiniJson.parse(bad)).as(bad).isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Test
    void elRaizTieneQueSerUnObjeto() {
        assertThatThrownBy(() -> MiniJson.parseObject("[1]")).isInstanceOf(IllegalArgumentException.class);
    }
}
