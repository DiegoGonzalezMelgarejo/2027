import { cloneElement, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

// Piezas de interfaz compartidas por todas las pantallas.

/** Carga datos de la API y expone recargar(); vuelve a cargar cuando cambian las dependencias. */
export function useCargar<T>(fn: () => Promise<T>, deps: unknown[], inicial: T) {
  const [datos, setDatos] = useState<T>(inicial);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const turno = useRef(0);

  const recargar = useCallback(async () => {
    const mio = ++turno.current;
    setCargando(true);
    setError(null);
    try {
      const d = await fnRef.current();
      if (mio === turno.current) setDatos(d);
    } catch (e) {
      if (mio === turno.current) setError((e as Error).message);
    } finally {
      if (mio === turno.current) setCargando(false);
    }
  }, []);

  useEffect(() => {
    recargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { datos, setDatos, cargando, error, recargar };
}

/** Ejecuta una acción mostrando su error; devuelve true si salió bien. */
export function useAccion() {
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const ejecutar = useCallback(async (fn: () => Promise<unknown>) => {
    setError(null);
    setOcupado(true);
    try {
      await fn();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setOcupado(false);
    }
  }, []);
  return { error, setError, ocupado, ejecutar };
}

export function Aviso({ tipo = "error", children, onReintentar }: {
  tipo?: "error" | "info" | "ok" | "alerta";
  children: ReactNode;
  /** Para errores de carga: muestra un botón que vuelve a pedir los datos. */
  onReintentar?: () => void;
}) {
  if (!children) return null;
  return <div className={`aviso aviso-${tipo}`} role={tipo === "error" ? "alert" : "status"}>
      {children}
      {onReintentar ? <button className="btn-sec" onClick={onReintentar}>Reintentar</button> : null}
    </div>;
}

export function Cargando({ activo }: { activo: boolean }) {
  if (!activo) return null;
  return (
    <div className="esqueleto" role="status">
      <span className="solo-lector">Cargando…</span>
      <i /><i /><i />
    </div>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="vacio">{children}</p>;
}

export function Insignia({ color, children }: { color: "verde" | "rojo" | "ambar" | "gris" | "azul"; children: ReactNode }) {
  return <span className={`insignia insignia-${color}`}>{children}</span>;
}

/** Barra de avance: cuánto va de un total. El dato se lee en el texto que la acompaña. */
export function Avance({ parte, total }: { parte: number; total: number }) {
  const fraccion = total > 0 ? Math.min(1, parte / total) : 0;
  return <span className="avance" aria-hidden="true"><i style={{ transform: `scaleX(${fraccion})` }} /></span>;
}

export function Encabezado({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="encabezado">
      <h1>{titulo}</h1>
      <div className="acciones">{children}</div>
    </div>
  );
}

export function Modal({ titulo, onCerrar, children, ancho }: {
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
  ancho?: boolean;
}) {
  // <dialog> nativo: el navegador retiene el foco adentro y lo devuelve al botón que lo abrió.
  const ref = useRef<HTMLDialogElement>(null);
  // Un clic afuera o Escape no debe borrar un formulario a medio llenar.
  const escrito = useRef(false);
  const cerrar = () => {
    if (!escrito.current || confirm("¿Cerrar y descartar lo que escribió?")) onCerrar();
  };
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLElement>(".modal-cuerpo :is(input, select)")?.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal ${ancho ? "modal-ancho" : ""}`}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        cerrar();
      }}
      onChange={() => { escrito.current = true; }}
      onMouseDown={(e) => e.target === e.currentTarget && cerrar()}
    >
      <div className="modal-cuerpo">
        <div className="modal-titulo">
          <h2>{titulo}</h2>
          <button className="btn-icono" onClick={cerrar} aria-label="Cerrar"><X size={20} aria-hidden="true" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Campo({ etiqueta, children, ayuda }: { etiqueta: string; children: ReactNode; ayuda?: string }) {
  const id = useId();
  // Si el contenido es un solo control (input, select o un selector propio que reciba id),
  // la etiqueta se asocia a él por id: así los lectores de pantalla lo anuncian bien.
  const control = isValidElement<{ id?: string }>(children) && children.type !== "div" && children.type !== "span";
  return (
    <div className="campo">
      {control ? <label htmlFor={children.props.id ?? id}>{etiqueta}</label> : <span>{etiqueta}</span>}
      {control ? cloneElement(children, { id: children.props.id ?? id }) : children}
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
}

/** Formulario dentro de un modal con botones Guardar / Cancelar. */
export function Formulario({ onGuardar, onCancelar, error, ocupado, children, textoGuardar = "Guardar" }: {
  onGuardar: () => void;
  onCancelar: () => void;
  error: string | null;
  ocupado: boolean;
  children: ReactNode;
  textoGuardar?: string;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onGuardar();
      }}
    >
      <div className="rejilla">{children}</div>
      <Aviso>{error}</Aviso>
      <div className="pie-modal">
        <button type="button" className="btn-sec" onClick={onCancelar}>Cancelar</button>
        <button type="submit" disabled={ocupado}>{ocupado ? "Guardando…" : textoGuardar}</button>
      </div>
    </form>
  );
}

// --------------------------------------------------------------- formatos

const moneda = new Intl.NumberFormat("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const dinero = (n: number | null | undefined) => (n == null ? "—" : `$\u00a0${moneda.format(n)}`);

export function fecha(iso: string | null | undefined) {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Convierte "" en null para enviar campos opcionales a la API. */
export const nulo = (s: string) => (s.trim() === "" ? null : s.trim());

export const numONulo = (s: string) => (s.trim() === "" ? null : Number(s));

export const titulo = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");
