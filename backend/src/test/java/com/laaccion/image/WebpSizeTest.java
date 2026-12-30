package com.laaccion.image;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.junit.jupiter.api.Test;

class WebpSizeTest {

    /** Imágenes de verdad, de un solo color, hechas con cada una de las tres cabeceras que tiene el formato. */
    private static final String LOSSY_40X30 = "UklGRkIAAABXRUJQVlA4IDYAAAAwAwCdASooAB4AP3G202G0ryqmJWgCkC4JZwDKeA8K"
            + "eFAAAP7mzlY190n6nuRyZE6MAAAAAAA=";
    private static final String LOSSLESS_17X9 = "UklGRh4AAABXRUJQVlA4TBEAAAAvEAACAAdQj+LVo/+BiOh/AAA=";
    private static final String EXTENDED_33X21 = "UklGRmYAAABXRUJQVlA4WAoAAAAQAAAAIAAAFAAAQUxQSAoAAAABB1DAiAhERP8DVlA4"
            + "IDYAAAAwAwCdASohABUAP3G202G0ryqmJWgCkC4JZwDKeA8KeFAAAP7mzlY190n6nuRyZE6MAAAAAAA=";

    @Test
    void leeElTamanoEnLasTresCabeceras() {
        assertThat(WebpSize.read(Base64.getDecoder().decode(LOSSY_40X30))).containsExactly(40, 30);
        assertThat(WebpSize.read(Base64.getDecoder().decode(LOSSLESS_17X9))).containsExactly(17, 9);
        assertThat(WebpSize.read(Base64.getDecoder().decode(EXTENDED_33X21))).containsExactly(33, 21);
    }

    @Test
    void siNoEntiendeLaCabeceraNoSeInventaNada() {
        assertThat(WebpSize.read(null)).isNull();
        assertThat(WebpSize.read(new byte[12])).isNull();
        assertThat(WebpSize.read(("RIFF\0\0\0\0WEBPVP8 " + " ".repeat(20)).getBytes(StandardCharsets.ISO_8859_1))).isNull();
        assertThat(WebpSize.read(("RIFF\0\0\0\0WEBPotro" + " ".repeat(20)).getBytes(StandardCharsets.ISO_8859_1))).isNull();
    }
}
