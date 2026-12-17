import { api } from "../api";
import type { Documento } from "../types";
import { Aviso, Cargando, Insignia, Vacio, fecha, hoy, useAccion, useCargar } from "./ui";

/** Checklist de documentos de una inscripción: solo se marca entregado o no entregado. */
export function PanelDocumentos({ inscripcionId, editable }: { inscripcionId: number; editable: boolean }) {
  const docs = useCargar(() => api.get<Documento[]>(`/inscripciones/${inscripcionId}/documentos`), [inscripcionId], []);
  const accion = useAccion();

  const marcar = (d: Documento, entregado: boolean) =>
    accion.ejecutar(async () => {
      const r = await api.put<Documento>(`/documentos/${d.id}`, { entregado, fecha: entregado ? hoy() : null });
      docs.setDatos(docs.datos.map((x) => (x.id === d.id ? r : x)));
    });

  const pendientes = docs.datos.filter((d) => d.obligatorio && !d.entregado).length;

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
              <li key={d.id} className={d.entregado ? "hecho" : ""}>
                <label className="check">
                  <input type="checkbox" checked={d.entregado} disabled={!editable || accion.ocupado} onChange={(e) => marcar(d, e.target.checked)} />
                  <span>
                    <b>{d.requisito}</b> {d.obligatorio ? <Insignia color="ambar">Obligatorio</Insignia> : <Insignia color="gris">Opcional</Insignia>}
                    <div className="tenue">
                      {d.entregado
                        ? `Entregado el ${fecha(d.fecha)}${d.recibidoPor ? ` · recibió ${d.recibidoPor}` : ""}`
                        : d.fechaLimite ? `Fecha límite: ${fecha(d.fechaLimite)}` : "Pendiente"}
                    </div>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
