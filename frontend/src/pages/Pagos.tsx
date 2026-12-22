import { Link } from "react-router";
import { api } from "../api";
import { useFiltro, useFiltroId } from "../filtros";
import { usePeriodo } from "../periodo";
import type { Aptitud } from "../types";
import { SelectorSacramento } from "../components/selectores";
import { PanelEstadoCuenta } from "../components/PanelEstadoCuenta";
import { Aviso, Cargando, Encabezado, Insignia, Vacio, dinero, useCargar } from "../components/ui";

/** Caja: elegir un alumno inscrito y registrar pagos de sus cuotas. */
export default function Pagos() {
  const { periodo } = usePeriodo();
  const [sacramentoId, setSacramentoId] = useFiltroId("sacramentoId");
  const [texto, setTexto] = useFiltro("q");
  const [deuda, setDeuda] = useFiltro("deuda");
  const soloDeuda = deuda === "1";
  const [elegida, setElegida] = useFiltroId("inscripcionId");

  // El reporte de aptitud trae, en una sola llamada, el saldo obligatorio pendiente de cada inscripción.
  const lista = useCargar(
    () => (periodo ? api.get<Aptitud[]>("/reportes/aptitud", { periodoId: periodo.id, sacramentoId }) : Promise.resolve([])),
    [periodo?.id, sacramentoId],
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
        <span className="tenue">Saldo obligatorio pendiente del periodo: <b>{dinero(deudaTotal)}</b></span>
      </Encabezado>
      <Aviso onReintentar={lista.recargar}>{lista.error}</Aviso>
      <div className="dos-paneles">
        <div className="tarjeta panel-sesiones">
          <div className="filtros columna">
            <input type="search" placeholder="Buscar alumno…" value={texto} onChange={(e) => setTexto(e.target.value)} />
            <SelectorSacramento valor={sacramentoId} onCambio={setSacramentoId} />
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
