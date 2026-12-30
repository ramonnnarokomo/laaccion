package com.laaccion.image;

import java.nio.charset.StandardCharsets;

/**
 * Ancho y alto de un WebP, leídos de su cabecera (Java no trae lector de WebP). Con ellos la página reserva
 * el hueco de la foto antes de descargarla y el texto no da saltos.
 */
final class WebpSize {

    private WebpSize() {
    }

    /** {ancho, alto}, o {@code null} si la cabecera no se entiende. */
    static int[] read(byte[] data) {
        if (data == null || data.length < 30) {
            return null;
        }
        return switch (new String(data, 12, 4, StandardCharsets.US_ASCII)) {
            // Con pérdida: marca de inicio 9D 01 2A y dos números de 14 bits.
            case "VP8 " -> at(data, 23) == 0x9D && at(data, 24) == 0x01 && at(data, 25) == 0x2A
                    ? size(little(data, 26, 2) & 0x3FFF, little(data, 28, 2) & 0x3FFF)
                    : null;
            // Sin pérdida: marca 2F y dos números de 14 bits seguidos, guardados con uno menos.
            case "VP8L" -> at(data, 20) == 0x2F
                    ? size((little(data, 21, 4) & 0x3FFF) + 1, ((little(data, 21, 4) >> 14) & 0x3FFF) + 1)
                    : null;
            // Formato extendido (transparencia, perfil de color, metadatos): dos números de 24 bits, con uno menos.
            case "VP8X" -> size(little(data, 24, 3) + 1, little(data, 27, 3) + 1);
            default -> null;
        };
    }

    private static int[] size(int width, int height) {
        return width > 0 && height > 0 ? new int[] {width, height} : null;
    }

    private static int at(byte[] data, int index) {
        return data[index] & 0xFF;
    }

    private static int little(byte[] data, int offset, int bytes) {
        int value = 0;
        for (int i = bytes - 1; i >= 0; i--) {
            value = (value << 8) | at(data, offset + i);
        }
        return value;
    }
}
