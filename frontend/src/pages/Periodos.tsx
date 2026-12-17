import { useState } from "react";
import { api } from "../api";
import { usePeriodo } from "../periodo";
import type { EstadoPeriodo, Periodo } from "../types";
import { Aviso, Campo, Encabezado, Formulario, Insignia, Modal, fecha, titulo, useAccion } from "../components/ui";

const COLOR: Record<EstadoPeriodo, "azul" | "verde" | "gris"> = { PLANIFICADO: "azul", ABIERTO: "verde", CERRADO: "gris" };

export default function Periodos() {
  const { periodos, recargar, elegir } = usePeriodo();
  const [editando, setEditando] = useState<Periodo | "nuevo" | null>(null);
  const accion = useAccion();
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cambiarEstado = (p: Periodo, estado: EstadoPeriodo) => {
    if (estado === "CERRADO" && !confirm(`¿Cerrar el periodo ${p.nombre}? Ya no se podrá modificar nada en él.`)) return;
    accion.ejecutar(async () => {
      await api.put(`/periodos/${p.id}/estado`, { estado });
      await recargar();
    });
  };

  const registrarAptitud = (p: Periodo) => {
    if (!confirm(`Se guardará APTO o NO APTO en cada inscripción vigente de ${p.nombre}. ¿Continuar?`)) return;
    setMensaje(null);
    accion.ejecutar(async () => {
      const r = await api.post<{ apto: boolean }[]>(`/periodos/${p.id}/registrar-aptitud`);
      const aptos = r.filter((x) => x.apto).length;
      setMensaje(`Resultado guardado: ${aptos} aptos y ${r.length - aptos} no aptos.`);
    });
  };

  return (
    <>
      <Encabezado titulo="Periodos">
        <button onClick={() => setEditando("nuevo")}>Nuevo periodo</button>
      </Encabezado>
      <Aviso>{accion.error}</Aviso>
      <Aviso tipo="ok">{mensaje}</Aviso>
      <div className="tarjeta">
        <table>
          <thead>
            <tr><th>Nombre</th><th>Desde</th><th>Hasta</th><th>Estado</th><th>Alerta de faltas</th><th>Nota mínima</th><th></th></tr>
          </thead>
          <tbody>
            {periodos.map((p) => (
              <tr key={p.id}>
                <td><b>{p.nombre}</b></td>
                <td>{fecha(p.fechaInicio)}</td>
                <td>{fecha(p.fechaFin)}</td>
                <td><Insignia color={COLOR[p.estado]}>{titulo(p.estado)}</Insignia></td>
                <td>{p.faltasAlerta} faltas</td>
                <td>{p.notaMinima}</td>
                <td className="derecha botones">
                  <button className="btn-sec" onClick={() => elegir(p.id)}>Trabajar en este</button>
                  {p.estado !== "CERRADO" && <button className="btn-sec" onClick={() => setEditando(p)}>Editar</button>}
                  {p.estado === "PLANIFICADO" && <button onClick={() => cambiarEstado(p, "ABIERTO")}>Abrir</button>}
                  {p.estado === "ABIERTO" && (
                    <>
                      <button className="btn-sec" onClick={() => registrarAptitud(p)}>Guardar aptos</button>
                      <button className="btn-peligro" onClick={() => cambiarEstado(p, "CERRADO")}>Cerrar</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editando && (
        <FormPeriodo
          periodo={editando === "nuevo" ? null : editando}
          onCerrar={() => setEditando(null)}
          onGuardado={async () => {
            setEditando(null);
            await recargar();
          }}
        />
      )}
    </>
  );
}

function FormPeriodo({ periodo, onCerrar, onGuardado }: { periodo: Periodo | null; onCerrar: () => void; onGuardado: () => void }) {
  const [f, setF] = useState({
    nombre: periodo?.nombre ?? "",
    fechaInicio: periodo?.fechaInicio ?? "",
    fechaFin: periodo?.fechaFin ?? "",
    faltasAlerta: String(periodo?.faltasAlerta ?? 3),
    notaMinima: String(periodo?.notaMinima ?? 3),
  });
  const { error, ocupado, ejecutar } = useAccion();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const guardar = () =>
    ejecutar(async () => {
      const cuerpo = { ...f, faltasAlerta: Number(f.faltasAlerta), notaMinima: Number(f.notaMinima) };
      if (periodo) await api.put(`/periodos/${periodo.id}`, cuerpo);
      else await api.post("/periodos", cuerpo);
    }).then((ok) => ok && onGuardado());

  return (
    <Modal titulo={periodo ? `Editar ${periodo.nombre}` : "Nuevo periodo"} onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado}>
        <Campo etiqueta="Nombre"><input value={f.nombre} onChange={set("nombre")} required placeholder="2027" /></Campo>
        <Campo etiqueta="Fecha de inicio"><input type="date" value={f.fechaInicio} onChange={set("fechaInicio")} required /></Campo>
        <Campo etiqueta="Fecha de fin"><input type="date" value={f.fechaFin} onChange={set("fechaFin")} required /></Campo>
        <Campo etiqueta="Faltas para la alerta" ayuda="Faltas sin justificar; solo avisa, no impide ser apto">
          <input type="number" min={1} value={f.faltasAlerta} onChange={set("faltasAlerta")} required />
        </Campo>
        <Campo etiqueta="Nota mínima de trabajos" ayuda="Promedio de 0 a 5 para ser apto">
          <input type="number" min={0} max={5} step={0.1} value={f.notaMinima} onChange={set("notaMinima")} required />
        </Campo>
      </Formulario>
    </Modal>
  );
}
