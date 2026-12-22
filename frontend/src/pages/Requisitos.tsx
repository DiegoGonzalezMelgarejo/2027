import { useState } from "react";
import { api } from "../api";
import { usePeriodo } from "../periodo";
import type { Requisito, RequisitoPeriodo } from "../types";
import { SelectorSacramento } from "../components/selectores";
import {
  Aviso, Campo, Cargando, Encabezado, Formulario, Insignia, Modal, Vacio, nulo, useAccion, useCargar,
} from "../components/ui";

export default function Requisitos() {
  const { periodo, sacramentos } = usePeriodo();
  const [sacramentoId, setSacramentoId] = useState<number | "">("");
  const catalogo = useCargar(() => api.get<Requisito[]>("/requisitos"), [], []);
  const delPeriodo = useCargar(
    () =>
      periodo && sacramentoId
        ? api.get<RequisitoPeriodo[]>(`/periodos/${periodo.id}/requisitos`, { sacramentoId })
        : Promise.resolve([]),
    [periodo?.id, sacramentoId],
    [],
  );
  const [agregando, setAgregando] = useState(false);
  const [editandoCat, setEditandoCat] = useState<Requisito | "nuevo" | null>(null);
  const accion = useAccion();

  const cambiar = (rp: RequisitoPeriodo, cambios: { obligatorio?: boolean; fechaLimite?: string }) =>
    accion.ejecutar(async () => {
      await api.patch(`/requisitos-periodo/${rp.id}`, cambios);
      await delPeriodo.recargar();
    });

  const sacramento = sacramentos.find((s) => s.id === sacramentoId);

  return (
    <>
      <Encabezado titulo="Requisitos" />

      <div className="tarjeta">
        <div className="tarjeta-titulo">
          <h2>Documentos que se piden en {periodo?.nombre ?? "el periodo"}</h2>
          <div className="filtros">
            <SelectorSacramento valor={sacramentoId} onCambio={setSacramentoId} todos={false} />
            <button disabled={!sacramentoId || periodo?.estado === "CERRADO"} onClick={() => setAgregando(true)}>Agregar requisito</button>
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
                <thead><tr><th>Documento</th><th>Obligatorio</th><th>Fecha límite</th></tr></thead>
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
          <button className="btn-sec" onClick={() => setEditandoCat("nuevo")}>Nuevo documento</button>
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
                <td className="derecha"><button className="btn-sec" onClick={() => setEditandoCat(r)}>Editar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {agregando && periodo && sacramentoId && (
        <FormRequisitoPeriodo
          periodoId={periodo.id}
          periodoAbierto={periodo.estado === "ABIERTO"}
          sacramentoId={sacramentoId}
          catalogo={catalogo.datos.filter((r) => r.activo && !delPeriodo.datos.some((d) => d.requisitoId === r.id))}
          onCerrar={() => setAgregando(false)}
          onGuardado={() => {
            setAgregando(false);
            delPeriodo.recargar();
          }}
        />
      )}
      {editandoCat && (
        <FormRequisito
          r={editandoCat === "nuevo" ? null : editandoCat}
          onCerrar={() => setEditandoCat(null)}
          onGuardado={() => {
            setEditandoCat(null);
            catalogo.recargar();
            delPeriodo.recargar();
          }}
        />
      )}
    </>
  );
}

function FormRequisitoPeriodo({ periodoId, periodoAbierto, sacramentoId, catalogo, onCerrar, onGuardado }: {
  periodoId: number;
  periodoAbierto: boolean;
  sacramentoId: number;
  catalogo: Requisito[];
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [requisitoId, setRequisitoId] = useState("");
  const [obligatorio, setObligatorio] = useState(true);
  const [fechaLimite, setFechaLimite] = useState("");
  const [aplicar, setAplicar] = useState(true);
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () =>
    ejecutar(() =>
      api.post("/requisitos-periodo", {
        periodoId,
        sacramentoId,
        requisitoId: Number(requisitoId),
        obligatorio,
        fechaLimite: nulo(fechaLimite),
        aplicarAInscritos: periodoAbierto && aplicar,
      }),
    ).then((ok) => ok && onGuardado());

  return (
    <Modal titulo="Agregar requisito al periodo" onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado} textoGuardar="Agregar">
        <Campo etiqueta="Documento">
          <select value={requisitoId} onChange={(e) => setRequisitoId(e.target.value)} required>
            <option value="">Elija…</option>
            {catalogo.map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Fecha límite"><input type="date" value={fechaLimite} onChange={(e) => setFechaLimite(e.target.value)} /></Campo>
        <label className="check"><input type="checkbox" checked={obligatorio} onChange={(e) => setObligatorio(e.target.checked)} /> Obligatorio para ser apto</label>
        {periodoAbierto && (
          <label className="check">
            <input type="checkbox" checked={aplicar} onChange={(e) => setAplicar(e.target.checked)} /> Pedirlo también a los alumnos ya inscritos
          </label>
        )}
      </Formulario>
    </Modal>
  );
}

function FormRequisito({ r, onCerrar, onGuardado }: { r: Requisito | null; onCerrar: () => void; onGuardado: () => void }) {
  const [nombre, setNombre] = useState(r?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(r?.descripcion ?? "");
  const [activo, setActivo] = useState(r?.activo ?? true);
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () =>
    ejecutar(async () => {
      const cuerpo = { nombre, descripcion: nulo(descripcion), activo };
      if (r) await api.put(`/requisitos/${r.id}`, cuerpo);
      else await api.post("/requisitos", cuerpo);
    }).then((ok) => ok && onGuardado());

  return (
    <Modal titulo={r ? "Editar documento" : "Nuevo documento"} onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado}>
        <Campo etiqueta="Nombre"><input value={nombre} onChange={(e) => setNombre(e.target.value)} required placeholder="Partida de bautismo" /></Campo>
        <Campo etiqueta="Descripción"><input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} /></Campo>
        <label className="check"><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activo</label>
      </Formulario>
    </Modal>
  );
}
