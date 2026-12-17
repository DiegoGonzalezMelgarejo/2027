package com.parroquia.catequesis;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Recorre el ciclo de un periodo contra una base PostgreSQL real (vacia).
 * Se ejecuta solo si existe la variable TEST_DB_URL, por ejemplo:
 * TEST_DB_URL=jdbc:postgresql://localhost:5432/catequesis_test TEST_DB_USUARIO=postgres TEST_DB_CLAVE=postgres mvn verify
 */
@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = ".+")
@TestPropertySource(properties = {
        "spring.datasource.url=${TEST_DB_URL}",
        "spring.datasource.username=${TEST_DB_USUARIO:postgres}",
        "spring.datasource.password=${TEST_DB_CLAVE:}",
        "app.jwt-secreto=secreto-de-pruebas-0123456789-0123456789",
        "app.admin-usuario=coordinador",
        "app.admin-clave=clave-de-pruebas"
})
class FlujoCompletoTest {

    @Autowired
    MockMvc mvc;

    private String token(String usuario, String clave) throws Exception {
        String r = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"usuario\":\"" + usuario + "\",\"clave\":\"" + clave + "\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(r, "$.token");
    }

    private ResultActions llamar(MockHttpServletRequestBuilder req, String token, String cuerpo) throws Exception {
        req.header("Authorization", "Bearer " + token);
        if (cuerpo != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(cuerpo);
        }
        return mvc.perform(req);
    }

    private long id(ResultActions r) throws Exception {
        return ((Number) JsonPath.read(r.andReturn().getResponse().getContentAsString(), "$.id")).longValue();
    }

    @Test
    void cicloDeUnPeriodo() throws Exception {
        mvc.perform(get("/api/periodos")).andExpect(status().isUnauthorized());
        String coord = token("coordinador", "clave-de-pruebas");

        long periodo = id(llamar(post("/api/periodos"), coord,
                "{\"nombre\":\"IT-" + System.nanoTime() + "\",\"fechaInicio\":\"2027-03-01\",\"fechaFin\":\"2027-12-15\"}")
                .andExpect(status().isCreated()));
        llamar(put("/api/periodos/" + periodo + "/estado"), coord, "{\"estado\":\"ABIERTO\"}").andExpect(status().isOk());

        long grupo = id(llamar(post("/api/grupos"), coord,
                "{\"periodoId\":" + periodo + ",\"sacramentoId\":2,\"nombre\":\"A\"}").andExpect(status().isCreated()));
        llamar(post("/api/requisitos-periodo"), coord,
                "{\"periodoId\":" + periodo + ",\"sacramentoId\":2,\"requisitoId\":1}").andExpect(status().isCreated());
        long concepto = id(llamar(post("/api/conceptos-pago"), coord,
                "{\"periodoId\":" + periodo + ",\"sacramentoId\":2,\"nombre\":\"Inscripción\",\"montoTotal\":90,\"numeroCuotas\":3}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.cuotas.length()").value(3)));

        long familia = id(llamar(post("/api/familias"), coord, "{\"nombre\":\"Familia IT\"}"));
        long alumno = id(llamar(post("/api/alumnos"), coord,
                "{\"familiaId\":" + familia + ",\"nombres\":\"Ana\",\"apellidos\":\"IT\",\"fechaNacimiento\":\"2018-01-01\"}"));

        String inscripcionJson = "{\"alumnoId\":" + alumno + ",\"periodoId\":" + periodo + ",\"sacramentoId\":2,\"grupoId\":" + grupo + "}";
        long inscripcion = id(llamar(post("/api/inscripciones"), coord, inscripcionJson).andExpect(status().isCreated()));
        llamar(post("/api/inscripciones"), coord, inscripcionJson).andExpect(status().isConflict());

        // Al inscribir se generan 1 documento pendiente y 3 cargos de 30
        llamar(get("/api/inscripciones/" + inscripcion + "/estado-cuenta"), coord, null)
                .andExpect(jsonPath("$.cargos.length()").value(3))
                .andExpect(jsonPath("$.saldo").value(90.00));

        // Precio especial de la familia: 45 por alumno, se recalculan los cargos
        llamar(post("/api/familias/" + familia + "/precios-especiales"), coord,
                "{\"conceptoPagoId\":" + concepto + ",\"montoTotal\":45,\"motivo\":\"Prueba\"}").andExpect(status().isOk());
        String cuenta = llamar(get("/api/inscripciones/" + inscripcion + "/estado-cuenta"), coord, null)
                .andExpect(jsonPath("$.saldo").value(45.00))
                .andReturn().getResponse().getContentAsString();

        llamar(get("/api/inscripciones/" + inscripcion + "/aptitud"), coord, null)
                .andExpect(jsonPath("$.requisitosCompletos").value(false))
                .andExpect(jsonPath("$.pagosAlDia").value(false))
                .andExpect(jsonPath("$.apto").value(false));

        // Catequista con su grupo: toma lista y califica
        long catequista = id(llamar(post("/api/catequistas"), coord, "{\"nombres\":\"Cat IT\"}"));
        llamar(post("/api/grupos/" + grupo + "/catequistas"), coord, "{\"catequistaId\":" + catequista + "}")
                .andExpect(status().isOk());
        String usuario = "cat" + System.nanoTime();
        llamar(post("/api/usuarios"), coord, "{\"nombreUsuario\":\"" + usuario + "\",\"clave\":\"clave12345\","
                + "\"nombreCompleto\":\"Cat\",\"rol\":\"CATEQUISTA\",\"catequistaId\":" + catequista + "}")
                .andExpect(status().isCreated());
        String cat = token(usuario, "clave12345");

        for (int s = 0; s < 3; s++) {
            long sesion = id(llamar(post("/api/grupos/" + grupo + "/sesiones"), cat,
                    "{\"fecha\":\"2027-03-0" + (s + 1) + "\"}").andExpect(status().isCreated()));
            llamar(put("/api/sesiones/" + sesion + "/asistencia"), cat,
                    "{\"marcas\":[{\"inscripcionId\":" + inscripcion + ",\"estado\":\"" + (s == 0 ? "TARDE" : "FALTA") + "\"}]}")
                    .andExpect(status().isOk());
        }
        long trabajo = id(llamar(post("/api/grupos/" + grupo + "/trabajos"), cat, "{\"titulo\":\"Dibujo\"}"));
        llamar(put("/api/trabajos/" + trabajo + "/notas"), cat,
                "{\"notas\":[{\"inscripcionId\":" + inscripcion + ",\"nota\":3.5}]}").andExpect(status().isOk());
        llamar(put("/api/trabajos/" + trabajo + "/notas"), cat,
                "{\"notas\":[{\"inscripcionId\":" + inscripcion + ",\"nota\":5.5}]}").andExpect(status().isBadRequest());

        // El catequista no registra pagos
        Number cargo = JsonPath.read(cuenta, "$.cargos[0].id");
        llamar(post("/api/cargos/" + cargo + "/pagos"), cat, "{\"monto\":1,\"metodo\":\"EFECTIVO\"}")
                .andExpect(status().isForbidden());

        // Secretaria: documento entregado y pago de todas las cuotas
        Number documento = JsonPath.read(llamar(get("/api/inscripciones/" + inscripcion + "/documentos"), coord, null)
                .andReturn().getResponse().getContentAsString(), "$[0].id");
        llamar(put("/api/documentos/" + documento), coord, "{\"entregado\":true}").andExpect(status().isOk());
        for (int c = 0; c < 3; c++) {
            Number cargoId = JsonPath.read(cuenta, "$.cargos[" + c + "].id");
            Number saldo = JsonPath.read(cuenta, "$.cargos[" + c + "].saldo");
            llamar(post("/api/cargos/" + cargoId + "/pagos"), coord,
                    "{\"monto\":" + saldo + ",\"metodo\":\"EFECTIVO\"}").andExpect(status().isCreated());
        }

        // Dos faltas (la tardanza no cuenta): sin alerta. Cumple todo: apto
        llamar(get("/api/inscripciones/" + inscripcion + "/aptitud"), cat, null)
                .andExpect(jsonPath("$.faltas").value(2))
                .andExpect(jsonPath("$.alertaFaltas").value(false))
                .andExpect(jsonPath("$.promedioTrabajos").value(3.5))
                .andExpect(jsonPath("$.apto").value(true));

        // Cerrar el periodo bloquea cambios
        llamar(put("/api/periodos/" + periodo + "/estado"), coord, "{\"estado\":\"CERRADO\"}").andExpect(status().isOk());
        llamar(put("/api/documentos/" + documento), coord, "{\"entregado\":false}").andExpect(status().isConflict());
    }
}
