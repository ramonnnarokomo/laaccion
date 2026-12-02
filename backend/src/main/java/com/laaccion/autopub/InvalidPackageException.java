package com.laaccion.autopub;

/** El paquete del repo de redacción no cumple el formato o las reglas: se rechaza y no se publica. */
class InvalidPackageException extends RuntimeException {

    private static final long serialVersionUID = 1L;

    InvalidPackageException(String message) {
        super(message);
    }
}
