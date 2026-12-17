package com.parroquia.catequesis.config;

import com.parroquia.catequesis.dominio.Rol;
import com.parroquia.catequesis.dominio.Usuario;
import com.parroquia.catequesis.repositorio.UsuarioRepositorio;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Crea el primer coordinador si la base de datos no tiene ningun usuario. */
@Component
public class UsuarioInicial implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(UsuarioInicial.class);

    private final UsuarioRepositorio usuarios;
    private final PasswordEncoder encoder;
    private final PropiedadesApp props;

    public UsuarioInicial(UsuarioRepositorio usuarios, PasswordEncoder encoder, PropiedadesApp props) {
        this.usuarios = usuarios;
        this.encoder = encoder;
        this.props = props;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (usuarios.count() > 0 || props.adminClave() == null || props.adminClave().isBlank()) {
            return;
        }
        Usuario admin = new Usuario();
        admin.setNombreUsuario(props.adminUsuario() == null ? "coordinador" : props.adminUsuario());
        admin.setClaveHash(encoder.encode(props.adminClave()));
        admin.setNombreCompleto("Coordinador");
        admin.setRol(Rol.COORDINADOR);
        usuarios.save(admin);
        log.info("Usuario inicial '{}' creado con rol COORDINADOR", admin.getNombreUsuario());
    }
}
