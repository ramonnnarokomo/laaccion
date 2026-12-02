package com.laaccion.autopub;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Cada 10 minutos mira si hay artículos nuevos en el repo de redacción. */
@Component
public class AutoPublishJob {

    private static final Logger log = LoggerFactory.getLogger(AutoPublishJob.class);

    private final AutoPublishProperties properties;
    private final AutoPublishService service;

    AutoPublishJob(AutoPublishProperties properties, AutoPublishService service) {
        this.properties = properties;
        this.service = service;
    }

    @Scheduled(initialDelayString = "${app.autopub.initial-delay:PT2M}",
            fixedDelayString = "${app.autopub.poll-delay:PT10M}")
    public void run() {
        if (!properties.active()) {
            return;
        }
        try {
            service.runOnce();
        } catch (RuntimeException ex) {
            // GitHub caído, token mal puesto...: se reintenta en la siguiente vuelta. Nunca se escribe el token.
            log.warn("Publicador automático: no se ha podido revisar el repo ({}).", ex.getClass().getSimpleName()
                    + (ex.getMessage() == null ? "" : ": " + ex.getMessage()));
        }
    }
}
