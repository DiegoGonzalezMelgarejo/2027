import { Link } from "react-router";
import { api } from "../api";
import { useAuth } from "../auth";
import { usePeriodo } from "../periodo";
import type { Aptitud, Grupo } from "../types";
import { useGrupos } from "../components/selectores";
import { Aviso, Cargando, Insignia, Vacio, dinero, fecha, useCargar } from "../components/ui";

export default function Inicio() {
  const { sesion } = useAuth();
  const { periodo } = usePeriodo();
  if (!periodo) {
    return (
      <div className="tarjeta">
        <h1>Bienvenido, {sesion?.nombre}</h1>
        <Vacio>
          Todavía no hay periodos.{" "}
          {sesion?.rol === "COORDINADOR" ? <>Empiece creando uno en <Link to="/periodos">Periodos</Link>.</> : "Pida al coordinador que cree uno."}
        </Vacio>
      </div>
    );
  }
  return sesion?.rol === "CATEQUISTA" ? <InicioCatequista /> : <Tablero />;
}

function Tablero() {
  const { periodo, sacramentos } = usePeriodo();
  const rep = useCargar(
    () => api.get<Aptitud[]>("/reportes/aptitud", { periodoId: periodo!.id }),
    [periodo?.id],
    [],
  );
  const d = rep.datos;
  const alertas = d.filter((a) => a.alertaFaltas);
  const docs = d.filter((a) => !a.requisitosCompletos);
  const deuda = d.filter((a) => !a.pagosAlDia);
  const aptos = d.filter((a) => a.apto).length;

  return (
    <>
      <h1>Periodo {periodo?.nombre}</h1>
      <p className="tenue">{fecha(periodo?.fechaInicio)} al {fecha(periodo?.fechaFin)} · {sacramentos.filter((s) => s.activo).length} sacramentos activos</p>
      <Aviso>{rep.error}</Aviso>
      <Cargando activo={rep.cargando} />
      {!rep.cargando && (<>
      <div className="indicadores">
        <Link to="/inscripciones" className="indicador"><b>{d.length}</b><span>Inscritos vigentes</span></Link>
        <Link to="/aptitud" className="indicador verde"><b>{aptos}</b><span>Aptos hoy</span></Link>
        <Link to="/aptitud" className="indicador rojo"><b>{alertas.length}</b><span>Con alerta de faltas</span></Link>
        <Link to="/aptitud" className="indicador ambar"><b>{docs.length}</b><span>Con documentos pendientes</span></Link>
        <Link to="/pagos" className="indicador ambar"><b>{dinero(deuda.reduce((s, a) => s + a.saldoPendiente, 0))}</b><span>Saldo pendiente ({deuda.length} alumnos)</span></Link>
      </div>
      <div className="columnas">
        <ListaCorta titulo="Alerta de faltas" vacio="Nadie llegó al límite de faltas." items={alertas.map((a) => ({ id: a.inscripcionId, texto: a.alumno, extra: `${a.faltas} faltas · ${a.grupo ?? "sin grupo"}` }))} />
        <ListaCorta titulo="Documentos pendientes" vacio="Todos entregaron sus documentos." items={docs.map((a) => ({ id: a.inscripcionId, texto: a.alumno, extra: a.requisitosPendientes.join(", ") }))} />
      </div>
      </>)}
    </>
  );
}

function ListaCorta({ titulo, vacio, items }: { titulo: string; vacio: string; items: { id: number; texto: string; extra: string }[] }) {
  return (
    <div className="tarjeta">
      <h2>{titulo} {items.length > 0 && <Insignia color="gris">{items.length}</Insignia>}</h2>
      {items.length === 0 ? <Vacio>{vacio}</Vacio> : (
        <ul className="lista-simple">
          {items.slice(0, 10).map((i) => (
            <li key={i.id}><Link to={`/inscripciones/${i.id}`}>{i.texto}</Link><div className="tenue">{i.extra}</div></li>
          ))}
          {items.length > 10 && <li className="tenue">y {items.length - 10} más…</li>}
        </ul>
      )}
    </div>
  );
}

function InicioCatequista() {
  const { sesion } = useAuth();
  const grupos = useGrupos();
  return (
    <>
      <h1>Hola, {sesion?.nombre}</h1>
      <Aviso>{grupos.error}</Aviso>
      <Cargando activo={grupos.cargando} />
      {!grupos.cargando && grupos.datos.length === 0 && <Vacio>No tiene grupos asignados en este periodo.</Vacio>}
      <div className="columnas">
        {grupos.datos.map((g) => <TarjetaGrupo key={g.id} g={g} />)}
      </div>
    </>
  );
}

function TarjetaGrupo({ g }: { g: Grupo }) {
  const { periodo } = usePeriodo();
  const rep = useCargar(() => api.get<Aptitud[]>("/reportes/aptitud", { periodoId: periodo!.id, grupoId: g.id }), [g.id], []);
  const alertas = rep.datos.filter((a) => a.alertaFaltas);
  return (
    <div className="tarjeta">
      <h2>{g.sacramento} · {g.nombre}</h2>
      <p className="tenue">{[g.diaSemana, g.hora?.slice(0, 5), g.aula].filter(Boolean).join(" · ") || "Sin horario"} · {rep.datos.length} alumnos</p>
      {alertas.length > 0 && (
        <Aviso tipo="alerta">Alerta de faltas: {alertas.map((a) => `${a.alumno} (${a.faltas})`).join(", ")}</Aviso>
      )}
      <div className="botones">
        <Link className="boton" to={`/asistencia?grupoId=${g.id}`}>Tomar asistencia</Link>
        <Link className="boton btn-sec" to={`/trabajos?grupoId=${g.id}`}>Notas</Link>
        <Link className="boton btn-sec" to="/aptitud">Estado de apto</Link>
      </div>
    </div>
  );
}
