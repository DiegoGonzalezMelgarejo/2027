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

        String inscripcionJson = "{\"alumnoId\":" + alumno + ",\"periodoId\":" + periodo + ",\"sacramentoIds\":[2],\"grupoId\":" + grupo + "}";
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

        // Detalle del grupo: la catequista ve la asistencia, pero no las cuentas
        llamar(get("/api/grupos/" + grupo + "/asistencia"), cat, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.sesiones.length()").value(3))
                .andExpect(jsonPath("$.sesiones[0].fecha").value("2027-03-03"))
                .andExpect(jsonPath("$.marcas.length()").value(3))
                .andExpect(jsonPath("$.alumnos.length()").value(1))
                .andExpect(jsonPath("$.alumnos[0].faltas").value(2));

        // Una sesion creada por error: se corrige la fecha, se quita una marca y se borra con su lista
        long error = id(llamar(post("/api/grupos/" + grupo + "/sesiones"), cat, "{\"fecha\":\"2027-03-20\"}"));
        llamar(put("/api/grupos/" + grupo + "/sesiones/" + error), cat, "{\"fecha\":\"2027-03-10\",\"tema\":\"Credo\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.fecha").value("2027-03-10"));
        String marca = "{\"marcas\":[{\"inscripcionId\":" + inscripcion + ",\"estado\":%s}]}";
        llamar(put("/api/sesiones/" + error + "/asistencia"), cat, marca.formatted("\"FALTA\""))
                .andExpect(jsonPath("$[0].estado").value("FALTA"));
        llamar(put("/api/sesiones/" + error + "/asistencia"), cat, marca.formatted("null"))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].estado").isEmpty());
        llamar(put("/api/sesiones/" + error + "/asistencia"), cat, marca.formatted("\"FALTA\"")).andExpect(status().isOk());
        llamar(delete("/api/sesiones/" + error), cat, null).andExpect(status().isNoContent());
        llamar(get("/api/grupos/" + grupo + "/asistencia"), cat, null)
                .andExpect(jsonPath("$.sesiones.length()").value(3))
                .andExpect(jsonPath("$.alumnos[0].faltas").value(2));
        llamar(get("/api/grupos/" + grupo + "/cuentas"), cat, null).andExpect(status().isForbidden());
        long ajeno = id(llamar(post("/api/grupos"), coord,
                "{\"periodoId\":" + periodo + ",\"sacramentoId\":2,\"nombre\":\"B\"}"));
        llamar(get("/api/grupos/" + ajeno + "/asistencia"), cat, null).andExpect(status().isForbidden());
        long sesionAjena = id(llamar(post("/api/grupos/" + ajeno + "/sesiones"), coord, "{\"fecha\":\"2027-03-01\"}"));
        llamar(delete("/api/sesiones/" + sesionAjena), cat, null).andExpect(status().isForbidden());
        llamar(put("/api/grupos/" + grupo + "/sesiones/" + sesionAjena), coord, "{\"fecha\":\"2027-03-01\"}")
                .andExpect(status().isConflict());
        llamar(get("/api/grupos/" + ajeno + "/cuentas"), coord, null).andExpect(jsonPath("$.length()").value(0));

        // Resumen del periodo: todas las cuentas vigentes, que la catequista no ve
        llamar(get("/api/periodos/" + periodo + "/cuentas"), coord, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].saldo").value(0));
        llamar(get("/api/periodos/" + periodo + "/cuentas"), cat, null).andExpect(status().isForbidden());
        llamar(get("/api/periodos/999999/cuentas"), coord, null).andExpect(status().isNotFound());

        // Detalle del catequista: solo sus grupos, y solo lo consulta el coordinador
        llamar(get("/api/catequistas/" + catequista + "/grupos"), coord, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(grupo))
                .andExpect(jsonPath("$[0].catequistas[0].rol").value("TITULAR"));
        llamar(get("/api/catequistas/" + catequista + "/grupos"), cat, null).andExpect(status().isForbidden());
        llamar(get("/api/catequistas/999999/grupos"), coord, null).andExpect(status().isNotFound());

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

    /** Prepara Comunion y Confirmacion a la vez: dos fichas, un solo grupo y cobro de los dos con descuento. */
    @Test
    void variosSacramentosEnUnSoloGrupo() throws Exception {
        String coord = token("coordinador", "clave-de-pruebas");
        long periodo = id(llamar(post("/api/periodos"), coord,
                "{\"nombre\":\"IV-" + System.nanoTime() + "\",\"fechaInicio\":\"2027-03-01\",\"fechaFin\":\"2027-12-15\"}"));
        String enPeriodo = "{\"periodoId\":" + periodo + ",";
        long gComunion = id(llamar(post("/api/grupos"), coord, enPeriodo + "\"sacramentoId\":2,\"nombre\":\"Com\"}"));
        long gConfirmacion = id(llamar(post("/api/grupos"), coord, enPeriodo + "\"sacramentoId\":3,\"nombre\":\"Conf\"}"));
        long conceptoConf = 0;
        for (int s = 2; s <= 3; s++) {
            llamar(post("/api/requisitos-periodo"), coord, enPeriodo + "\"sacramentoId\":" + s
                    + ",\"requisitoId\":1,\"vigenciaDias\":90}").andExpect(status().isCreated());
            conceptoConf = id(llamar(post("/api/conceptos-pago"), coord, enPeriodo + "\"sacramentoId\":" + s
                    + ",\"nombre\":\"Inscripción\",\"montoTotal\":100,\"numeroCuotas\":2}").andExpect(status().isCreated()));
        }
        long alumno = id(llamar(post("/api/alumnos"), coord, "{\"nombres\":\"Leo\",\"apellidos\":\"IV\","
                + "\"tipoDocumento\":\"TI\",\"fechaNacimiento\":\"2012-01-01\",\"lugarNacimiento\":\"Cali\",\"nombreMadre\":\"Eva Ruiz\"}"));
        String deAlumno = "{\"alumnoId\":" + alumno + ",\"periodoId\":" + periodo + ",";

        // Empieza en Comunion, con grupo, lista y nota
        long comunion = id(llamar(post("/api/inscripciones"), coord,
                deAlumno + "\"sacramentoIds\":[2],\"grupoId\":" + gComunion + "}").andExpect(status().isCreated())
                .andExpect(jsonPath("$.grupo").value("Com"))
                .andExpect(jsonPath("$.avisos[0]").value(org.hamcrest.Matchers.containsString("bautizado"))));
        long sesion = id(llamar(post("/api/grupos/" + gComunion + "/sesiones"), coord, "{\"fecha\":\"2027-03-06\"}"));
        llamar(put("/api/sesiones/" + sesion + "/asistencia"), coord,
                "{\"marcas\":[{\"inscripcionId\":" + comunion + ",\"estado\":\"FALTA\"}]}").andExpect(status().isOk());

        // Ya bautizado en otra parroquia
        llamar(put("/api/alumnos/" + alumno + "/fichas/1"), coord,
                "{\"recibido\":true,\"fecha\":\"2012-05-01\",\"parroquia\":\"San José\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.faltantes.length()").value(0));
        llamar(post("/api/inscripciones"), coord, deAlumno + "\"sacramentoIds\":[1]}").andExpect(status().isConflict());

        // Se agrega Confirmacion: el grupo debe ser de Confirmacion y la Comunion lo comparte
        llamar(post("/api/inscripciones"), coord,
                deAlumno + "\"sacramentoIds\":[3],\"grupoId\":" + gComunion + "}").andExpect(status().isConflict());
        long confirmacion = id(llamar(post("/api/inscripciones"), coord, deAlumno + "\"sacramentoIds\":[3]}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.grupo").isEmpty())
                .andExpect(jsonPath("$.avisos[0]").value(org.hamcrest.Matchers.containsString("Sale del grupo Com"))));
        llamar(put("/api/inscripciones/" + comunion + "/grupo"), coord, "{\"grupoId\":" + gConfirmacion + "}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.grupo").value("Conf"));
        llamar(get("/api/inscripciones/" + confirmacion), coord, null).andExpect(jsonPath("$.grupo").value("Conf"));

        // En la lista del grupo sale una vez; en el estado de apto, una por sacramento
        long sesion2 = id(llamar(post("/api/grupos/" + gConfirmacion + "/sesiones"), coord, "{\"fecha\":\"2027-03-13\"}"));
        llamar(get("/api/sesiones/" + sesion2 + "/asistencia"), coord, null)
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].inscripcionId").value((int) confirmacion));
        llamar(put("/api/sesiones/" + sesion2 + "/asistencia"), coord,
                "{\"marcas\":[{\"inscripcionId\":" + confirmacion + ",\"estado\":\"FALTA\"}]}").andExpect(status().isOk());
        long trabajo = id(llamar(post("/api/grupos/" + gConfirmacion + "/trabajos"), coord, "{\"titulo\":\"Ensayo\"}"));
        llamar(put("/api/trabajos/" + trabajo + "/notas"), coord,
                "{\"notas\":[{\"inscripcionId\":" + confirmacion + ",\"nota\":4}]}").andExpect(status().isOk());
        llamar(get("/api/reportes/aptitud?periodoId=" + periodo + "&grupoId=" + gConfirmacion), coord, null)
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].faltas").value(2)).andExpect(jsonPath("$[1].faltas").value(2))
                .andExpect(jsonPath("$[0].promedioTrabajos").value(4.0)).andExpect(jsonPath("$[1].promedioTrabajos").value(4.0));

        // La partida se entrega una vez y vale para los dos; salio hace mas de 90 dias
        Number doc = JsonPath.read(llamar(get("/api/inscripciones/" + comunion + "/documentos"), coord, null)
                .andReturn().getResponse().getContentAsString(), "$[0].id");
        llamar(put("/api/documentos/" + doc), coord,
                "{\"entregado\":true,\"fecha\":\"2027-03-10\",\"fechaExpedicion\":\"2026-10-01\"}")
                .andExpect(jsonPath("$.vencido").value(true));
        llamar(get("/api/inscripciones/" + confirmacion + "/documentos"), coord, null)
                .andExpect(jsonPath("$[0].entregado").value(true));
        llamar(put("/api/documentos/" + doc), coord, "{\"entregado\":false,\"noAplica\":true}").andExpect(status().isOk());
        llamar(get("/api/inscripciones/" + confirmacion + "/documentos"), coord, null)
                .andExpect(jsonPath("$[0].entregado").value(false)).andExpect(jsonPath("$[0].noAplica").value(false));
        llamar(get("/api/inscripciones/" + comunion + "/aptitud"), coord, null)
                .andExpect(jsonPath("$.requisitosCompletos").value(true));

        // Paga los dos; el descuento sale de la ultima cuota y deja la anotacion
        String cuentaConf = "/api/inscripciones/" + confirmacion;
        llamar(get("/api/inscripciones/" + comunion + "/estado-cuenta"), coord, null).andExpect(jsonPath("$.saldo").value(100.00));
        // En las cuentas del grupo entran los dos sacramentos, aunque solo Confirmacion lleve el grupo
        llamar(get("/api/grupos/" + gConfirmacion + "/cuentas"), coord, null)
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].saldo").value(100.00)).andExpect(jsonPath("$[1].saldo").value(100.00));
        llamar(get("/api/grupos/" + gComunion + "/cuentas"), coord, null).andExpect(jsonPath("$.length()").value(0));
        String descuento = "{\"conceptoPagoId\":" + conceptoConf + ",\"valor\":%s,\"motivo\":\"%s\"}";
        llamar(post(cuentaConf + "/descuentos"), coord, descuento.formatted("60", "")).andExpect(status().isBadRequest());
        llamar(post(cuentaConf + "/descuentos"), coord, descuento.formatted("101", "x")).andExpect(status().isConflict());
        Number descuentoId = JsonPath.read(llamar(post(cuentaConf + "/descuentos"), coord,
                descuento.formatted("60", "Dos sacramentos")).andExpect(status().isOk())
                .andExpect(jsonPath("$.cargos[0].monto").value(40.00)).andExpect(jsonPath("$.cargos[1].monto").value(0))
                .andExpect(jsonPath("$.descuentos[0].motivo").value("Dos sacramentos"))
                .andReturn().getResponse().getContentAsString(), "$.descuentos[0].id");
        llamar(delete(cuentaConf + "/descuentos/" + descuentoId), coord, null).andExpect(jsonPath("$.saldo").value(100.00));

        // Ficha de Confirmacion: padrino menor y sin confirmar solo avisa; recibirla cambia la inscripcion
        String ficha = "/api/alumnos/" + alumno + "/fichas/3";
        String padrino = "{\"tipo\":\"PADRINO\",\"nombres\":\"Juan\",\"fechaNacimiento\":\"2015-01-01\",\"confirmado\":false}";
        llamar(put(ficha), coord, "{\"recibido\":false,\"padrinos\":[" + padrino + "," + padrino + "]}").andExpect(status().isConflict());
        llamar(put(ficha), coord, "{\"recibido\":true,\"fecha\":\"2999-01-01\"}").andExpect(status().isConflict());
        llamar(put(ficha), coord, "{\"recibido\":false,\"padrinos\":[" + padrino + "]}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.avisos.length()").value(2));
        llamar(put(ficha), coord, "{\"recibido\":true,\"fecha\":\"2026-01-02\",\"padrinos\":[" + padrino + "]}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.avisos.length()").value(0))
                .andExpect(jsonPath("$.faltantes").value(org.hamcrest.Matchers.contains(
                        "Parroquia", "Ministro", "Aviso a la parroquia de bautismo")));
        llamar(get("/api/inscripciones/" + confirmacion), coord, null).andExpect(jsonPath("$.estado").value("RECIBIO_SACRAMENTO"));
        llamar(put(ficha), coord, "{\"recibido\":false}").andExpect(jsonPath("$.padrinos.length()").value(0));
        llamar(get("/api/inscripciones/" + confirmacion), coord, null).andExpect(jsonPath("$.estado").value("ACTIVO"));
        llamar(get("/api/alumnos/" + alumno + "/fichas"), coord, null).andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[1].faltantes[0]").value("Fecha de la confesión"));
    }
}
