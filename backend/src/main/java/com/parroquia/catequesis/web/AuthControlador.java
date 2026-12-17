package com.parroquia.catequesis.web;

import com.parroquia.catequesis.servicio.AuthServicio;
import com.parroquia.catequesis.web.dto.AuthDtos.LoginReq;
import com.parroquia.catequesis.web.dto.AuthDtos.LoginResp;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthControlador {

    private final AuthServicio servicio;

    public AuthControlador(AuthServicio servicio) {
        this.servicio = servicio;
    }

    @PostMapping("/login")
    public LoginResp login(@Valid @RequestBody LoginReq req) {
        return servicio.login(req);
    }
}
