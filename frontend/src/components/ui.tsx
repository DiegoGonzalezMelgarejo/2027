import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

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

export function Aviso({ tipo = "error", children }: { tipo?: "error" | "info" | "ok" | "alerta"; children: ReactNode }) {
  if (!children) return null;
  return <div className={`aviso aviso-${tipo}`}>{children}</div>;
}

export function Cargando({ activo }: { activo: boolean }) {
  return activo ? <p className="tenue">Cargando…</p> : null;
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="vacio">{children}</p>;
}

export function Insignia({ color, children }: { color: "verde" | "rojo" | "ambar" | "gris" | "azul"; children: ReactNode }) {
  return <span className={`insignia insignia-${color}`}>{children}</span>;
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
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onCerrar]);
  return (
    <div className="fondo-modal" onMouseDown={(e) => e.target === e.currentTarget && onCerrar()}>
      <div className={`modal ${ancho ? "modal-ancho" : ""}`} role="dialog" aria-label={titulo}>
        <div className="modal-titulo">
          <h2>{titulo}</h2>
          <button className="btn-icono" onClick={onCerrar} aria-label="Cerrar">×</button>
        </div>
        {children}
      </div>
    </div>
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

export const dinero = (n: number | null | undefined) => (n == null ? "—" : `$ ${moneda.format(n)}`);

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
