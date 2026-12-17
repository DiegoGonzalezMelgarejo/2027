import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { alSesionExpirada, api, guardarToken, leerToken } from "./api";
import type { LoginResp, Rol } from "./types";

export interface Sesion {
  usuario: string;
  nombre: string;
  rol: Rol;
  catequistaId: number | null;
  expira: number; // milisegundos
}

interface AuthCtx {
  sesion: Sesion | null;
  ingresar: (usuario: string, clave: string) => Promise<void>;
  salir: () => void;
  /** true si el rol del usuario está entre los indicados */
  puede: (...roles: Rol[]) => boolean;
}

const Ctx = createContext<AuthCtx | null>(null);

/** Lee los datos del usuario desde el propio token (claims sub, nombre, rol, catequistaId, exp). */
function decodificar(token: string): Sesion | null {
  try {
    const parte = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(parte)
        .split("")
        .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
        .join(""),
    );
    const c = JSON.parse(json);
    const s: Sesion = {
      usuario: c.sub,
      nombre: c.nombre ?? c.sub,
      rol: c.rol,
      catequistaId: c.catequistaId ?? null,
      expira: c.exp * 1000,
    };
    return s.expira > Date.now() ? s : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(() => {
    const t = leerToken();
    const s = t ? decodificar(t) : null;
    if (!s) guardarToken(null);
    return s;
  });

  const salir = useCallback(() => {
    guardarToken(null);
    setSesion(null);
  }, []);

  useEffect(() => alSesionExpirada(salir), [salir]);

  // Cierra la sesión cuando vence el token, aunque la pestaña quede abierta.
  useEffect(() => {
    if (!sesion) return;
    const t = setTimeout(salir, Math.max(0, sesion.expira - Date.now()));
    return () => clearTimeout(t);
  }, [sesion, salir]);

  const ingresar = useCallback(async (usuario: string, clave: string) => {
    const r = await api.post<LoginResp>("/auth/login", { usuario, clave });
    guardarToken(r.token);
    setSesion(decodificar(r.token));
  }, []);

  const valor = useMemo<AuthCtx>(
    () => ({ sesion, ingresar, salir, puede: (...roles) => !!sesion && roles.includes(sesion.rol) }),
    [sesion, ingresar, salir],
  );

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth fuera de AuthProvider");
  return c;
}
