import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { api } from "../api";
import { useFiltro, useFiltroId } from "../filtros";
import { usePeriodo } from "../periodo";
import type { Aptitud, Cuenta, Grupo } from "../types";
import { SelectorGrupo, SelectorSacramento, useGrupos } from "../components/selectores";
import { PanelEstadoCuenta } from "../components/PanelEstadoCuenta";
import { EstadoCobro, PanelPagosGrupo, ResumenCobros, sumar } from "../components/PanelPagosGrupo";
import { Aviso, Cargando, Encabezado, Insignia, Vacio, dinero, useCargar } from "../components/ui";

/** Los cobros del periodo, alumno por alumno o grupo por grupo. El grupo elegido se conserva al cambiar de vista. */
export default function Pagos() {
  const [params] = useSearchParams();
  // Cada vista se monta de nuevo al entrar, y así toma sus filtros de la dirección.
  return params.get("vista") === "grupos" ? <PorGrupo /> : <PorAlumno />;
}

const direccion = (grupoId: number | "", porGrupo: boolean) => {
  const p = new URLSearchParams();
  if (porGrupo) p.set("vista", "grupos");
  if (grupoId) p.set("grupoId", String(grupoId));
  return `/pagos${p.size ? `?${p}` : ""}`;
};

function Vistas({ porGrupo, grupoId }: { porGrupo: boolean; grupoId: number | "" }) {
  return (
    <nav className="segmentos vistas" aria-label="Ver los pagos">
      {([[false, "Por alumno"], [true, "Por grupo"]] as const).map(([v, texto]) => (
        <Link key={texto} to={direccion(grupoId, v)} className={v === porGrupo ? "activa" : ""} aria-current={v === porGrupo ? "page" : undefined}>{texto}</Link>
      ))}
    </nav>
  );
}

/** Caja: elegir un alumno inscrito y registrar pagos de sus cuotas. */
function PorAlumno() {
  const { periodo } = usePeriodo();
  const [sacramentoId, setSacramentoId] = useFiltroId("sacramentoId");
  const [grupoId, setGrupoId] = useFiltroId("grupoId");
  const grupos = useGrupos();
  const [texto, setTexto] = useFiltro("q");
  const [deuda, setDeuda] = useFiltro("deuda");
  const soloDeuda = deuda === "1";
  const [elegida, setElegida] = useFiltroId("inscripcionId");

  // El reporte de aptitud trae, en una sola llamada, el saldo obligatorio pendiente de cada inscripción.
  const lista = useCargar(
    () => (periodo ? api.get<Aptitud[]>("/reportes/aptitud", { periodoId: periodo.id, sacramentoId, grupoId }) : Promise.resolve([])),
    [periodo?.id, sacramentoId, grupoId],
    [],
  );
  const visibles = lista.datos
    .filter((a) => a.alumno.toLowerCase().includes(texto.toLowerCase()) && (!soloDeuda || !a.pagosAlDia))
    .sort((a, b) => a.alumno.localeCompare(b.alumno));
  const deudaTotal = lista.datos.reduce((s, a) => s + a.saldoPendiente, 0);
  const actual = lista.datos.find((a) => a.inscripcionId === elegida);

  return (
    <>
      <Encabezado titulo="Pagos">
        <span className="tenue">Saldo obligatorio pendiente {grupoId ? "del grupo" : "del periodo"}: <b>{dinero(deudaTotal)}</b></span>
      </Encabezado>
      <Vistas porGrupo={false} grupoId={grupoId} />
      <Aviso onReintentar={lista.recargar}>{lista.error}</Aviso>
      <Aviso onReintentar={grupos.recargar}>{grupos.error}</Aviso>
      <div className="dos-paneles">
        <div className="tarjeta panel-sesiones">
          <div className="filtros columna">
            <input type="search" placeholder="Buscar alumno…" value={texto} onChange={(e) => setTexto(e.target.value)} />
            <SelectorSacramento valor={sacramentoId} onCambio={setSacramentoId} />
            <SelectorGrupo grupos={grupos.datos} valor={grupoId} onCambio={setGrupoId} />
            <label className="check"><input type="checkbox" checked={soloDeuda} onChange={(e) => setDeuda(e.target.checked ? "1" : "")} /> Solo con saldo pendiente</label>
          </div>
          <Cargando activo={lista.cargando} />
          {!lista.cargando && visibles.length === 0 && <Vacio>Sin resultados.</Vacio>}
          <ul className="lista-sesiones">
            {visibles.map((a) => (
              <li key={a.inscripcionId}>
                <button className={a.inscripcionId === elegida ? "activa" : ""} onClick={() => setElegida(a.inscripcionId)}>
                  <b>{a.alumno}</b>
                  <div className="tenue fila-doble">
                    <span>{a.sacramento}</span>
                    {a.pagosAlDia ? <Insignia color="verde">Al día</Insignia> : <span className="debe">Debe {dinero(a.saldoPendiente)}</span>}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div>
          {actual ? (
            <>
              <div className="tarjeta-titulo">
                <h2>{actual.alumno} <span className="tenue">· {actual.sacramento}</span></h2>
                <Link to={`/inscripciones/${actual.inscripcionId}`}>Ver inscripción</Link>
              </div>
              <PanelEstadoCuenta key={actual.inscripcionId} inscripcionId={actual.inscripcionId} editable={periodo?.estado !== "CERRADO"} />
            </>
          ) : (
            <div className="tarjeta"><Vacio>Elija un alumno para ver su estado de cuenta y registrar pagos.</Vacio></div>
          )}
        </div>
      </div>
    </>
  );
}

interface PagosPorGrupo {
  grupos: { g: Grupo; cuentas: Cuenta[] }[];
  reporte: Aptitud[];
}

/** Cuánto falta por cobrar en cada grupo y, al abrir uno, la cuenta de cada alumno. */
function PorGrupo() {
  const { periodo } = usePeriodo();
  const [params] = useSearchParams();
  const elegido = Number(params.get("grupoId")) || "";
  const navegar = useNavigate();
  const carga = useCargar<PagosPorGrupo>(async () => {
    if (!periodo) return { grupos: [], reporte: [] };
    const [grupos, reporte] = await Promise.all([
      api.get<Grupo[]>("/grupos", { periodoId: periodo.id }),
      api.get<Aptitud[]>("/reportes/aptitud", { periodoId: periodo.id }),
    ]);
    const cuentas = await Promise.all(grupos.map((g) => api.get<Cuenta[]>(`/grupos/${g.id}/cuentas`)));
    return { grupos: grupos.map((g, i) => ({ g, cuentas: cuentas[i] })), reporte };
  }, [periodo?.id], { grupos: [], reporte: [] });
  const { grupos, reporte } = carga.datos;
  // Un grupo de otro periodo no está en la lista: se muestran todos.
  const actual = grupos.find(({ g }) => g.id === elegido);

  return (
    <>
      <Encabezado titulo="Pagos" />
      <Vistas porGrupo grupoId={actual?.g.id ?? ""} />
      <Aviso onReintentar={carga.recargar}>{carga.error}</Aviso>
      <Cargando activo={carga.cargando} />
      {!carga.cargando && !carga.error && (
        actual ? (
          <>
            <Link className="volver" to={direccion("", true)}><ArrowLeft size={16} aria-hidden="true" />Todos los grupos</Link>
            <PanelPagosGrupo titulo={`${actual.g.sacramento} · ${actual.g.nombre}`} cuentas={actual.cuentas} reporte={reporte} grupoId={actual.g.id} />
          </>
        ) : grupos.length === 0 ? <div className="tarjeta"><Vacio>No hay grupos en este periodo.</Vacio></div>
          : <TodosLosGrupos grupos={grupos} sinGrupo={reporte.filter((a) => a.grupo == null)} abrir={(id) => navegar(direccion(id, true))} />
      )}
    </>
  );
}

function TodosLosGrupos({ grupos, sinGrupo, abrir }: { grupos: PagosPorGrupo["grupos"]; sinGrupo: Aptitud[]; abrir: (id: number) => void }) {
  const alumnosSinGrupo = new Set(sinGrupo.map((a) => a.alumnoId)).size;
  return (
    <div className="tarjeta">
      <h2>Pagos por grupo</h2>
      <ResumenCobros cuentas={grupos.flatMap((x) => x.cuentas)} />
      {alumnosSinGrupo > 0 && (
        <p className="tenue">
          No se {alumnosSinGrupo === 1 ? "incluye 1 alumno" : `incluyen ${alumnosSinGrupo} alumnos`} sin grupo,
          con {dinero(sinGrupo.reduce((s, a) => s + a.saldoPendiente, 0))} de cobros obligatorios pendientes.
        </p>
      )}
      <div className="desplazable">
        <table className="cuentas-grupo clicable">
          <thead><tr><th>Grupo</th><th>Saldo</th><th>Estado</th><th>Pagado</th><th>Total</th></tr></thead>
          <tbody>
            {grupos.map(({ g, cuentas }) => {
              const alumnos = new Set(cuentas.map((c) => c.alumnoId)).size;
              const t = sumar(cuentas);
              return (
                <tr key={g.id} onClick={(e) => !(e.target as HTMLElement).closest("a") && abrir(g.id)}>
                  <td>
                    <Link className="fila-enlace" to={direccion(g.id, true)}>{g.nombre}</Link>
                    <div className="tenue">{g.sacramento} · {alumnos} {alumnos === 1 ? "alumno" : "alumnos"}</div>
                  </td>
                  <td>{dinero(t.saldo)}</td>
                  <td><EstadoCobro c={t} /></td>
                  <td>{dinero(t.pagado)}</td>
                  <td>{dinero(t.total)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
