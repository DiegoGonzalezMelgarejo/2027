package com.parroquia.catequesis.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;
import java.time.Duration;

/**
 * Sirve las pantallas (front compilado en {@code static/}) desde la misma dirección que la API.
 * En desarrollo esa carpeta no existe y las pantallas las sirve Vite.
 */
@Configuration
public class PantallasConfig implements WebMvcConfigurer {

    private static final String CARPETA = "classpath:/static/";

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registro) {
        // El nombre de estos archivos cambia con su contenido: el navegador los puede guardar.
        registro.addResourceHandler("/assets/**")
                .addResourceLocations(CARPETA + "assets/")
                .setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic());
        registro.addResourceHandler("/**")
                .addResourceLocations(CARPETA)
                .setCacheControl(CacheControl.noCache())
                .resourceChain(false)
                .addResolver(new RutaDePantalla());
    }

    /** Las rutas del front, como /alumnos/5, no son archivos: se responden con index.html. */
    private static class RutaDePantalla extends PathResourceResolver {
        @Override
        protected Resource getResource(String ruta, Resource carpeta) throws IOException {
            Resource archivo = super.getResource(ruta, carpeta);
            if (archivo != null) {
                return archivo;
            }
            boolean esPantalla = !ruta.startsWith("api/") && !ruta.startsWith("actuator/") && !ruta.contains(".");
            return esPantalla ? super.getResource("index.html", carpeta) : null;
        }
    }
}
