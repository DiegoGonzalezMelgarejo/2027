import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { ArrowLeft } from "lucide-react";
import { olvidarCambios, useCambiosSinGuardar } from "../cambios";
import { Aviso, Cargando, Encabezado } from "./ui";

/**
 * Salida de un formulario. `volver` regresa a la pantalla anterior y pregunta si hay algo escrito;
 * `terminar` sale después de guardar, sin preguntar, a la pantalla anterior o a la ruta indicada.
 * `alternativa` se usa cuando se entró escribiendo la dirección y no hay pantalla anterior.
 */
export function useVolver(alternativa: string) {
  const navegar = useNavigate();
  const { key } = useLocation();
  const volver = () => {
    if (key === "default") navegar(alternativa, { replace: true });
    else navegar(-1);
  };
  const terminar = (ruta?: string, state?: unknown) => {
    olvidarCambios();
    // El formulario ya enviado no debe quedar en el historial.
    if (ruta) navegar(ruta, { replace: true, state });
    else volver();
  };
  return { volver, terminar };
}

/** Pantalla para crear o modificar: título, campos y botones Cancelar / Guardar. */
export function Formulario({ titulo, onGuardar, onVolver, error, ocupado, children, textoGuardar = "Guardar" }: {
  titulo: string;
  onGuardar: () => void;
  onVolver: () => void;
  error: string | null;
  ocupado: boolean;
  children: ReactNode;
  textoGuardar?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [escrito, setEscrito] = useState(false);
  useCambiosSinGuardar(escrito);

  // Listo para escribir. En pantallas táctiles no, porque el teclado taparía el formulario.
  useEffect(() => {
    if (!matchMedia("(hover: hover)").matches) return;
    ref.current?.querySelector<HTMLElement>("input, select")?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <button type="button" className="volver" onClick={onVolver}><ArrowLeft size={16} aria-hidden="true" />Volver</button>
      <Encabezado titulo={titulo} />
      <form
        ref={ref}
        className="tarjeta formulario"
        aria-label={titulo}
        onChange={() => setEscrito(true)}
        onSubmit={(e) => {
          e.preventDefault();
          onGuardar();
        }}
      >
        <div className="rejilla">{children}</div>
        <Aviso>{error}</Aviso>
        <div className="pie-formulario">
          <button type="button" className="btn-sec" onClick={onVolver}>Cancelar</button>
          <button type="submit" disabled={ocupado}>{ocupado ? "Guardando…" : textoGuardar}</button>
        </div>
      </form>
    </>
  );
}

/** Espera los datos que el formulario necesita antes de mostrarlo. */
export function Esperar<T>({ carga, children }: {
  carga: { datos: T | null; cargando: boolean; error: string | null; recargar: () => void };
  children: (datos: T) => ReactNode;
}) {
  if (carga.error) return <Aviso onReintentar={carga.recargar}>{carga.error}</Aviso>;
  if (carga.cargando || carga.datos === null) return <Cargando activo />;
  return <>{children(carga.datos)}</>;
}

/** Busca un registro por el id de la dirección; si no está, el error se muestra en la pantalla. */
export function encontrar<T extends { id: number }>(lista: T[], id: string | undefined): T {
  const r = lista.find((x) => x.id === Number(id));
  if (!r) throw new Error("No se encontró el registro. Puede que ya no exista.");
  return r;
}
