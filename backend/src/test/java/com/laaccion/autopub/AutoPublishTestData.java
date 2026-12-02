package com.laaccion.autopub;

import java.util.List;

/** Paquetes de ejemplo para los tests del publicador automático. */
final class AutoPublishTestData {

    static final List<String> SECTIONS = List.of("la-accion", "la-asociacion");

    private AutoPublishTestData() {
    }

    /** Un cuerpo de unos 2.400 caracteres visibles, por encima del mínimo. */
    static String body() {
        String paragraph = "<p>La representación política en España descansa sobre listas cerradas y bloqueadas, "
                + "de modo que el votante elige un partido y no a las personas que se sientan en el Congreso. </p>";
        return paragraph.repeat(14);
    }

    static String json(String slug, String section, String verification, String body, String sourcesJson) {
        return """
                {
                  "version": 1,
                  "titulo": "Quién se sienta de verdad en el Congreso",
                  "slug": "%s",
                  "entradilla": "Una entradilla breve.",
                  "resumen": "Un resumen de más de cuarenta caracteres para la portada y los buscadores.",
                  "seccion": "%s",
                  "etiquetas": ["representación", "sistema electoral"],
                  "cuerpoHtml": "%s",
                  "imagen": "imagen.png",
                  "imagenAlt": "Ilustración de un hemiciclo con escaños vacíos.",
                  "fuentes": %s,
                  "verificacion": {"estado": "%s", "notas": "Datos comprobados contra las fuentes."}
                }
                """.formatted(slug, section, body.replace("\"", "\\\""), sourcesJson, verification);
    }

    static String twoSources() {
        return """
                [{"titulo": "Ley Orgánica 5/1985, del Régimen Electoral General", "url": "https://www.boe.es/buscar/act.php?id=BOE-A-1985-11672"},
                 {"titulo": "Congreso de los Diputados", "url": "https://www.congreso.es/"}]""";
    }

    static String valid(String slug) {
        return json(slug, "la-accion", "aprobado", body(), twoSources());
    }
}
