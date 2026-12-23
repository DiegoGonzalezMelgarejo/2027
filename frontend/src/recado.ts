import { useEffect, useState } from "react";
import type { Cargo, Pago } from "./types";

// Lo que un formulario le cuenta a la pantalla a la que vuelve: el pago que registró o la sesión que creó o corrigió.
// Se lee una sola vez.

interface Recado {
  pago?: { inscripcionId: number; pago: Pago; cargo: Cargo };
  sesionId?: number;
}

let pendiente: Recado = {};

export function dejarRecado(r: Recado) {
  pendiente = r;
}

export function useRecado(): Recado {
  const [recado] = useState(pendiente);
  useEffect(() => {
    pendiente = {};
  }, []);
  return recado;
}
