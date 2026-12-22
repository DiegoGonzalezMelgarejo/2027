import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { api } from "../api";
import { useFiltroId } from "../filtros";
import { usePeriodo } from "../periodo";
import type { Periodo, Requisito, RequisitoPeriodo } from "../types";
import { Esperar, Formulario, encontrar, useVolver } from "../components/Formulario";
import { SelectorSacramento } from "../components/selectores";
import {
  Aviso, Campo, Cargando, Encabezado, Insignia, Vacio, nulo, numONulo, useAccion, useCargar,
} from "../components/ui";

export default function Requisitos() {
  const { periodo, sacramentos } = usePeriodo();
  const [sacramentoId, setSacramentoId] = useFiltroId("sacramentoId");
  const catalogo = useCargar(() => api.get<Requisito[]>("/requisitos"), [], []);
  const delPeriodo = useCargar(
    () =>
      periodo && sacramentoId
        ? api.get<RequisitoPeriodo[]>(`/periodos/${periodo.id}/requisitos`, { sacramentoId })
        : Promise.resolve([]),
    [periodo?.id, sacramentoId],
    [],
  );
  const accion = useAccion();

  const cambiar = (rp: RequisitoPeriodo, cambios: Partial<Pick<RequisitoPeriodo, "obligatorio" | "fechaLimite" | "vigenciaDias">>) =>
    accion.ejecutar(async () => {
      // La API reemplaza los tres datos: se envían también los que no cambian.
      const { obligatorio, fechaLimite, vigenciaDias } = { ...rp, ...cambios };
      await api.patch(`/requisitos-periodo/${rp.id}`, { obligatorio, fechaLimite, vigenciaDias });
      await delPeriodo.recargar();
    });

  const sacramento = sacramentos.find((s) => s.id === sacramentoId);

  return (
    <>
      <Encabezado titulo="Documentos a pedir" />

      <div className="tarjeta">
        <div className="tarjeta-titulo">
          <h2>Documentos que se piden en {periodo?.nombre ?? "el periodo"}</h2>
          <div className="filtros">
            <SelectorSacramento valor={sacramentoId} onCambio={setSacramentoId} todos={false} />
            {sacramentoId && periodo?.estado !== "CERRADO" ? <Link className="boton" to={`/requisitos/agregar?sacramentoId=${sacramentoId}`}>Agregar requisito</Link> : null}
          </div>
        </div>
        <Aviso>{delPeriodo.error || accion.error}</Aviso>
        {!sacramentoId ? (
          <Vacio>Elija un sacramento para ver sus requisitos en este periodo.</Vacio>
        ) : (
          <>
            <Cargando activo={delPeriodo.cargando} />
            {!delPeriodo.cargando && delPeriodo.datos.length === 0 && <Vacio>{sacramento?.nombre} todavía no tiene requisitos en este periodo.</Vacio>}
            {delPeriodo.datos.length > 0 && (
              <table>
                <thead><tr><th>Documento</th><th>Obligatorio</th><th>Fecha límite</th><th>Vigencia</th></tr></thead>
                <tbody>
                  {delPeriodo.datos.map((rp) => (
                    <tr key={rp.id}>
                      <td>{rp.requisito}</td>
                      <td>
                        <label className="check">
                          <input
                            type="checkbox"
                            checked={rp.obligatorio}
                            disabled={periodo?.estado === "CERRADO"}
                            onChange={(e) => cambiar(rp, { obligatorio: e.target.checked })}
                          />
                          {rp.obligatorio ? "Sí" : "No"}
                        </label>
                      </td>
                      <td>
                        <input
                          type="date"
                          defaultValue={rp.fechaLimite ?? ""}
                          disabled={periodo?.estado === "CERRADO"}
                          onBlur={(e) => e.target.value && e.target.value !== rp.fechaLimite && cambiar(rp, { fechaLimite: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={1}
                          className="corto"
                          placeholder="No vence"
                          aria-label={`Vigencia en días de ${rp.requisito}`}
                          defaultValue={rp.vigenciaDias ?? ""}
                          disabled={periodo?.estado === "CERRADO"}
                          onBlur={(e) => numONulo(e.target.value) !== rp.vigenciaDias && cambiar(rp, { vigenciaDias: numONulo(e.target.value) })}
                        /> <span className="tenue">días</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>

      <div className="tarjeta">
        <div className="tarjeta-titulo">
          <h2>Catálogo de documentos</h2>
          <Link className="boton btn-sec" to="/requisitos/documentos/nuevo">Nuevo documento</Link>
        </div>
        <Aviso onReintentar={catalogo.recargar}>{catalogo.error}</Aviso>
        <table>
          <thead><tr><th>Nombre</th><th>Descripción</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {catalogo.datos.map((r) => (
              <tr key={r.id}>
                <td>{r.nombre}</td>
                <td className="tenue">{r.descripcion ?? "—"}</td>
                <td>{r.activo ? <Insignia color="verde">Activo</Insignia> : <Insignia color="gris">Inactivo</Insignia>}</td>
                <td className="derecha"><Link className="boton btn-sec" to={`/requisitos/documentos/${r.id}/editar`}>Editar</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function AgregarRequisito() {
  const { periodo } = usePeriodo();
  const [params] = useSearchParams();
  const sacramentoId = Number(params.get("sacramentoId"));
  // Los documentos activos que el sacramento todavía no pide en el periodo.
  const libres = useCargar<Requisito[] | null>(async () => {
    if (!periodo || !sacramentoId) throw new Error("Elija primero un sacramento en Documentos a pedir.");
    const [catalogo, pedidos] = await Promise.all([
      api.get<Requisito[]>("/requisitos"),
      api.get<RequisitoPeriodo[]>(`/periodos/${periodo.id}/requisitos`, { sacramentoId }),
    ]);
    return catalogo.filter((r) => r.activo && !pedidos.some((d) => d.requisitoId === r.id));
  }, [periodo?.id, sacramentoId], null);
  return <Esperar carga={libres}>{(catalogo) => <FormRequisitoPeriodo periodo={periodo!} sacramentoId={sacramentoId} catalogo={catalogo} />}</Esperar>;
}

function FormRequisitoPeriodo({ periodo, sacramentoId, catalogo }: { periodo: Periodo; sacramentoId: number; catalogo: Requisito[] }) {
  const { sacramentos } = usePeriodo();
  const periodoAbierto = periodo.estado === "ABIERTO";
  const { volver, terminar } = useVolver(`/requisitos?sacramentoId=${sacramentoId}`);
  const [requisitoId, setRequisitoId] = useState("");
  const [obligatorio, setObligatorio] = useState(true);
  const [fechaLimite, setFechaLimite] = useState("");
  const [vigencia, setVigencia] = useState("");
  const [aplicar, setAplicar] = useState(true);
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () =>
    ejecutar(() =>
      api.post("/requisitos-periodo", {
        periodoId: periodo.id,
        sacramentoId,
        requisitoId: Number(requisitoId),
        obligatorio,
        fechaLimite: nulo(fechaLimite),
        vigenciaDias: numONulo(vigencia),
        aplicarAInscritos: periodoAbierto && aplicar,
      }),
    ).then((ok) => ok && terminar());

  return (
    <Formulario titulo={`Agregar requisito a ${sacramentos.find((s) => s.id === sacramentoId)?.nombre ?? "el periodo"}`} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado} textoGuardar="Agregar">
      <Campo etiqueta="Documento">
        <select value={requisitoId} onChange={(e) => setRequisitoId(e.target.value)} required>
          <option value="">Elija…</option>
          {catalogo.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Fecha límite"><input type="date" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} /></Campo>
      <Campo etiqueta="Vigencia en días" ayuda="Ejemplo: 90 si la partida debe tener menos de 3 meses. Solo genera un aviso">
        <input type="number" min={1} value={vigencia} onChange={(e) => setVigencia(e.target.value)} />
      </Campo>
      <label className="check"><input type="checkbox" checked={obligatorio} onChange={(e) => setObligatorio(e.target.checked)} /> Obligatorio para ser apto</label>
      {periodoAbierto && (
        <label className="check">
          <input type="checkbox" checked={aplicar} onChange={(e) => setAplicar(e.target.checked)} /> Pedirlo también a los alumnos ya inscritos
        </label>
      )}
    </Formulario>
  );
}

export function EditarRequisito() {
  const { id } = useParams();
  const requisito = useCargar<Requisito | null>(async () => encontrar(await api.get<Requisito[]>("/requisitos"), id), [id], null);
  return <Esperar carga={requisito}>{(r) => <FormRequisito r={r} />}</Esperar>;
}

export function FormRequisito({ r }: { r?: Requisito }) {
  const { volver, terminar } = useVolver("/requisitos");
  const [nombre, setNombre] = useState(r?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(r?.descripcion ?? "");
  const [activo, setActivo] = useState(r?.activo ?? true);
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () =>
    ejecutar(async () => {
      const cuerpo = { nombre, descripcion: nulo(descripcion), activo };
      if (r) await api.put(`/requisitos/${r.id}`, cuerpo);
      else await api.post("/requisitos", cuerpo);
    }).then((ok) => ok && terminar());

  return (
    <Formulario titulo={r ? "Editar documento" : "Nuevo documento"} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <Campo etiqueta="Nombre"><input value={nombre} onChange={(e) => setNombre(e.target.value)} required placeholder="Partida de bautismo" /></Campo>
      <Campo etiqueta="Descripción"><input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} /></Campo>
      <label className="check"><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activo</label>
    </Formulario>
  );
}
