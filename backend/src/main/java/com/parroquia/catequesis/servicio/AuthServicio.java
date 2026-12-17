package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.config.PropiedadesApp;
import com.parroquia.catequesis.dominio.Usuario;
import com.parroquia.catequesis.repositorio.UsuarioRepositorio;
import com.parroquia.catequesis.web.dto.AuthDtos.LoginReq;
import com.parroquia.catequesis.web.dto.AuthDtos.LoginResp;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
public class AuthServicio {

    private final UsuarioRepositorio usuarios;
    private final PasswordEncoder encoder;
    private final JwtEncoder jwtEncoder;
    private final PropiedadesApp props;

    public AuthServicio(UsuarioRepositorio usuarios, PasswordEncoder encoder, JwtEncoder jwtEncoder,
                        PropiedadesApp props) {
        this.usuarios = usuarios;
        this.encoder = encoder;
        this.jwtEncoder = jwtEncoder;
        this.props = props;
    }

    @Transactional(readOnly = true)
    public LoginResp login(LoginReq req) {
        Usuario u = usuarios.findByNombreUsuario(req.usuario().trim())
                .filter(Usuario::isActivo)
                .filter(x -> encoder.matches(req.clave(), x.getClaveHash()))
                .orElseThrow(() -> new BadCredentialsException("Usuario o clave incorrectos"));
        Instant ahora = Instant.now();
        Instant expira = ahora.plus(props.jwtHorasVigencia(), ChronoUnit.HOURS);
        JwtClaimsSet.Builder claims = JwtClaimsSet.builder()
                .issuer("catequesis")
                .issuedAt(ahora)
                .expiresAt(expira)
                .subject(u.getNombreUsuario())
                .claim("rol", u.getRol().name())
                .claim("nombre", u.getNombreCompleto());
        if (u.getCatequista() != null) {
            claims.claim("catequistaId", u.getCatequista().getId());
        }
        String token = jwtEncoder.encode(JwtEncoderParameters.from(
                JwsHeader.with(MacAlgorithm.HS256).build(), claims.build())).getTokenValue();
        return new LoginResp(token, u.getNombreUsuario(), u.getNombreCompleto(), u.getRol(), expira);
    }
}
