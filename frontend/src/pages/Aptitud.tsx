import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "../api";
import { useAuth } from "../auth";
import { usePeriodo } from "../periodo";
import type { Aptitud as AptitudT } from "../types";
import { SelectorGrupo, SelectorSacramento, useGrupos } from "../components/selectores";
import { Camino, Palotes } from "../components/camino";
import { FormForzar } from "../components/PanelAptitud";
import { Aviso, Cargando, Encabezado, Insignia, Vacio, useCargar } from "../components/ui";

const FILTROS = ["todos", "aptos", "no-aptos", "alerta"] as const;
type Filtro = (typeof FILTROS)[number];

export default function Aptitud() {
  const { periodo } = usePeriodo();
  const { puede, sesion } = useAuth();
  const esCatequista = sesion?.rol === "CATEQUISTA";
  const grupos = useGrupos();
  const [params] = useSearchParams();
  const [sacramentoId, setSacramentoId] = useState<number | "">("");
  const [grupoId, setGrupoId] = useState<number | "">("");
  const [filtro, setFiltro] = useState<Filtro>(() => FILTROS.find((f) => f === params.get("filtro")) ?? "todos");
  const [forzando, setForzando] = useState<AptitudT | null>(null);

  // El catequista solo puede consultar un grupo suyo a la vez.
  const listo = !!periodo && (!esCatequista || !!grupoId);
  const rep = useCargar(
    () => (listo ? api.get<AptitudT[]>("/reportes/aptitud", { periodoId: periodo!.id, sacramentoId, grupoId }) : Promise.resolve([])),
    [periodo?.id, sacramentoId, grupoId, listo],
    [],
  );

  const datos = [...rep.datos].sort((a, b) => a.alumno.localeCompare(b.alumno));
  const visibles = datos.filter((a) =>
    filtro === "aptos" ? a.apto : filtro === "no-aptos" ? !a.apto : filtro === "alerta" ? a.alertaFaltas : true,
  );
  const aptos = datos.filter((a) => a.apto).length;
  const alertas = datos.filter((a) => a.alertaFaltas).length;
  const puedeForzar = puede("COORDINADOR") && periodo?.estado !== "CERRADO";
  const verInscripcion = !esCatequista;

  return (
    <>
      <Encabezado titulo="Estado de apto" />
      <p className="tenue">
        Apto = documentos obligatorios entregados, cuotas obligatorias pagadas y promedio de trabajos de al menos {periodo?.notaMinima ?? 3}.
        La alerta de {periodo?.faltasAlerta ?? 3} faltas sin justificar es solo un aviso.
      </p>
      <div className="filtros barra-filtros">
        {!esCatequista && <SelectorSacramento valor={sacramentoId} onCambio={setSacramentoId} />}
        <SelectorGrupo grupos={grupos.datos} valor={grupoId} onCambio={setGrupoId} sacramentoId={sacramentoId} autoElegir={esCatequista} />
        <div className="segmentos">
          {([["todos", `Todos (${datos.length})`], ["aptos", `Aptos (${aptos})`], ["no-aptos", `No aptos (${datos.length - aptos})`], ["alerta", `Alerta de faltas (${alertas})`]] as [Filtro, string][]).map(([v, t]) => (
            <button key={v} aria-pressed={filtro === v} className={filtro === v ? "activa" : ""} onClick={() => setFiltro(v)}>{t}</button>
          ))}
        </div>
      </div>
      <Aviso>{rep.error || grupos.error}</Aviso>
      <Cargando activo={rep.cargando} />
      {!rep.cargando && visibles.length === 0 && <Vacio>No hay alumnos con este filtro.</Vacio>}
      {visibles.length > 0 && (
        <div className="tarjeta desplazable">
          <table className="tabla-camino">
            <thead>
              <tr><th>Alumno</th><th>Grupo</th><th>Camino al sacramento</th><th>Faltas</th><th>Resultado</th><th></th></tr>
            </thead>
            <tbody>
              {visibles.map((a) => (
                <tr key={a.inscripcionId}>
                  <td><b>{a.alumno}</b></td>
                  <td>{a.grupo ?? "—"}</td>
                  <td><Camino a={a} /></td>
                  <td><span className="solo-lector">Faltas: </span><Palotes n={a.faltas} alerta={a.alertaFaltas} /> {a.alertaFaltas && <Insignia color="rojo">Alerta</Insignia>}</td>
                  <td>
                    {a.apto ? <Insignia color="verde">Apto</Insignia> : <Insignia color="gris">No apto</Insignia>}
                    {a.aptitudForzada != null && <span className="tenue" title={a.motivoForzado ?? ""}> (manual)</span>}
                  </td>
                  <td className="derecha botones">
                    {puedeForzar && <button className="btn-sec" onClick={() => setForzando(a)}>Cambiar</button>}
                    {verInscripcion && <Link to={`/inscripciones/${a.inscripcionId}`}>Detalle</Link>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {forzando && (
        <FormForzar
          a={forzando}
          onCerrar={() => setForzando(null)}
          onGuardado={(r) => {
            setForzando(null);
            rep.setDatos(rep.datos.map((x) => (x.inscripcionId === r.inscripcionId ? r : x)));
          }}
        />
      )}
    </>
  );
}
