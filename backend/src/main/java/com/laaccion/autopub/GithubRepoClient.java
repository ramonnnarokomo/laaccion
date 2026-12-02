package com.laaccion.autopub;

import java.util.List;

/** Lectura del repo privado de redacción. Va detrás de una interfaz para poder sustituirlo en los tests. */
public interface GithubRepoClient {

    /** Una entrada de un directorio: {@code type} es {@code dir} o {@code file}. */
    record Entry(String name, String path, String sha, String type, long size) {

        boolean isDir() {
            return "dir".equals(type);
        }
    }

    /** Lista un directorio del repo. Si no existe, devuelve una lista vacía. */
    List<Entry> list(String path);

    /** Descarga un archivo del repo (máximo 1 MB, el límite de la API de contenidos de GitHub). */
    byte[] read(String path);
}
