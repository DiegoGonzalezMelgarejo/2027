import { useState } from "react";
import { api } from "../api";
import type { Documento } from "../types";
import { Aviso, Cargando, Insignia, Vacio, fecha, hoy, useAccion, useCargar } from "./ui";

/** Checklist de documentos de una inscripción: se marca entregado, con su fecha de expedición, o que no aplica. */
export function PanelDocumentos({ inscripcionId, editable }: { inscripcionId: number; editable: boolean }) {
  const docs = useCargar(() => api.get<Documento[]>(`/inscripciones/${inscripcionId}/documentos`), [inscripcionId], []);
  const accion = useAccion();

  const guardar = (d: Documento, cambio: { entregado: boolean; noAplica?: boolean; fecha?: string | null; fechaExpedicion?: string | null }) =>
    accion.ejecutar(async () => {
      const r = await api.put<Documento>(`/documentos/${d.id}`, cambio);
      docs.setDatos(docs.datos.map((x) => (x.id === d.id ? r : x)));
    });

  const marcar = (d: Documento, entregado: boolean) => guardar(d, { entregado, fecha: entregado ? hoy() : null });

  const pendientes = docs.datos.filter((d) => d.obligatorio && !d.entregado && !d.noAplica).length;

  return (
    <div className="tarjeta">
      <Aviso>{docs.error || accion.error}</Aviso>
      <Cargando activo={docs.cargando} />
      {!docs.cargando && docs.datos.length === 0 && <Vacio>Este sacramento no pide documentos en el periodo.</Vacio>}
      {docs.datos.length > 0 && (
        <>
          <p>
            {pendientes === 0
              ? <Insignia color="verde">Documentos obligatorios completos</Insignia>
              : <Insignia color="ambar">Faltan {pendientes} documento{pendientes > 1 ? "s" : ""} obligatorio{pendientes > 1 ? "s" : ""}</Insignia>}
          </p>
          <ul className="checklist">
            {docs.datos.map((d) => (
              <li key={d.id} className={d.entregado || d.noAplica ? "hecho" : ""}>
                <label className="check">
                  <input type="checkbox" checked={d.entregado} disabled={!editable || accion.ocupado || d.noAplica} onChange={(e) => marcar(d, e.target.checked)} />
                  <span>
                    <b>{d.requisito}</b> {d.obligatorio ? <Insignia color="azul">Obligatorio</Insignia> : <Insignia color="gris">Opcional</Insignia>}
                    <div className="tenue">
                      {d.entregado
                        ? `Entregado el ${fecha(d.fecha)}${d.recibidoPor ? ` · recibió ${d.recibidoPor}` : ""}`
                        : d.noAplica ? "No aplica a este alumno"
                        : d.fechaLimite ? `Fecha límite: ${fecha(d.fechaLimite)}` : "Pendiente"}
                    </div>
                  </span>
                </label>
                <div className="detalle-documento">
                  {d.entregado && <Expedicion d={d} editable={editable} onCambio={(fechaExpedicion) => guardar(d, { entregado: true, fecha: d.fecha, fechaExpedicion })} />}
                  {d.vencido && <Insignia color="rojo">Expedido hace más de {d.vigenciaDias} días al entregarlo</Insignia>}
                  {editable && !d.entregado && (
                    <button type="button" className="enlace" disabled={accion.ocupado} onClick={() => guardar(d, { entregado: false, noAplica: !d.noAplica })}>
                      {d.noAplica ? "Sí se le pide" : "No aplica a este alumno"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Fecha de expedición: se guarda al salir del campo, no mientras se escribe. */
function Expedicion({ d, editable, onCambio }: { d: Documento; editable: boolean; onCambio: (fecha: string | null) => void }) {
  const [valor, setValor] = useState(d.fechaExpedicion ?? "");
  if (!editable) return d.fechaExpedicion ? <span className="tenue">Expedido el {fecha(d.fechaExpedicion)}</span> : null;
  return (
    <label className="en-linea">
      Expedido el
      <input type="date" max={hoy()} value={valor} onChange={(e) => setValor(e.target.value)}
        onBlur={() => (valor || null) !== d.fechaExpedicion && onCambio(valor || null)} />
    </label>
  );
}
