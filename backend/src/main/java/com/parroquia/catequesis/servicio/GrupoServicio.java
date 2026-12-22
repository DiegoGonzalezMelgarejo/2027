package com.parroquia.catequesis.servicio;

import com.parroquia.catequesis.dominio.*;
import com.parroquia.catequesis.repositorio.*;
import com.parroquia.catequesis.web.dto.PersonasDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class GrupoServicio {

    private final GrupoRepositorio grupos;
    private final GrupoCatequistaRepositorio grupoCatequistas;
    private final PeriodoRepositorio periodos;
    private final SacramentoRepositorio sacramentos;
    private final CatequistaRepositorio catequistas;
    private final Acceso acceso;

    public GrupoServicio(GrupoRepositorio grupos, GrupoCatequistaRepositorio grupoCatequistas,
                         PeriodoRepositorio periodos, SacramentoRepositorio sacramentos,
                         CatequistaRepositorio catequistas, Acceso acceso) {
        this.grupos = grupos;
        this.grupoCatequistas = grupoCatequistas;
        this.periodos = periodos;
        this.sacramentos = sacramentos;
        this.catequistas = catequistas;
        this.acceso = acceso;
    }

    /** El catequista solo ve sus grupos; los demas roles ven todos. */
    @Transactional(readOnly = true)
    public List<GrupoResp> listar(Long periodoId) {
        List<Grupo> lista = acceso.esCatequista()
                ? grupos.findByCatequista(acceso.catequistaId(), periodoId)
                : grupos.findByPeriodoIdOrderByNombre(periodoId);
        return lista.stream().map(g -> GrupoResp.de(g, grupoCatequistas.findByGrupoId(g.getId()))).toList();
    }

    /** Los grupos de un catequista en todos los periodos. */
    @Transactional(readOnly = true)
    public List<GrupoResp> delCatequista(Long catequistaId) {
        Buscar.o404(catequistas, catequistaId, "Catequista");
        return grupos.findHistorialCatequista(catequistaId).stream()
                .map(g -> GrupoResp.de(g, grupoCatequistas.findByGrupoId(g.getId()))).toList();
    }

    /** Busca el grupo y verifica que el usuario tenga acceso. */
    @Transactional(readOnly = true)
    public Grupo grupo(Long id) {
        Grupo g = Buscar.o404(grupos, id, "Grupo");
        acceso.verificarGrupo(g);
        return g;
    }

    @Transactional(readOnly = true)
    public GrupoResp detalle(Long id) {
        Grupo g = grupo(id);
        return GrupoResp.de(g, grupoCatequistas.findByGrupoId(id));
    }

    public GrupoResp guardar(Long id, GrupoReq req) {
        Grupo g = id == null ? new Grupo() : Buscar.o404(grupos, id, "Grupo");
        Periodo periodo = Buscar.o404(periodos, req.periodoId(), "Periodo");
        Buscar.periodoAbierto(periodo);
        g.setPeriodo(periodo);
        g.setSacramento(Buscar.o404(sacramentos, req.sacramentoId(), "Sacramento"));
        g.setNombre(req.nombre());
        g.setDiaSemana(req.diaSemana());
        g.setHora(req.hora());
        g.setAula(req.aula());
        g.setCupo(req.cupo());
        g = grupos.save(g);
        return GrupoResp.de(g, id == null ? List.of() : grupoCatequistas.findByGrupoId(id));
    }

    public GrupoResp asignarCatequista(Long grupoId, AsignacionReq req) {
        Grupo g = Buscar.o404(grupos, grupoId, "Grupo");
        Buscar.periodoAbierto(g.getPeriodo());
        if (grupoCatequistas.existsByGrupoIdAndCatequistaId(grupoId, req.catequistaId())) {
            throw new ReglaNegocioException("El catequista ya está asignado a este grupo");
        }
        GrupoCatequista gc = new GrupoCatequista();
        gc.setGrupo(g);
        gc.setCatequista(Buscar.o404(catequistas, req.catequistaId(), "Catequista"));
        gc.setRol(req.rol() == null ? RolCatequista.TITULAR : req.rol());
        grupoCatequistas.save(gc);
        return GrupoResp.de(g, grupoCatequistas.findByGrupoId(grupoId));
    }

    public void quitarCatequista(Long grupoId, Long catequistaId) {
        grupoCatequistas.findByGrupoId(grupoId).stream()
                .filter(gc -> gc.getCatequista().getId().equals(catequistaId))
                .findFirst()
                .ifPresentOrElse(grupoCatequistas::delete,
                        () -> {
                            throw new NoEncontradoException("Asignación del catequista", catequistaId);
                        });
    }
}
