import { useEffect } from "react";
import { useBlocker } from "react-router";

// Protege lo que se está escribiendo en la lista de asistencia, en las notas o en un formulario: antes de salir de la
// pantalla, cambiar de grupo, de sesión o de periodo, pregunta si se descarta.

const MENSAJE = "Hay cambios sin guardar. ¿Salir y descartarlos?";
let pendientes = false;

/** La pantalla avisa aquí si tiene cambios sin guardar. */
export function useCambiosSinGuardar(hay: boolean) {
  useEffect(() => {
    pendientes = hay;
    return () => {
      pendientes = false;
    };
  }, [hay]);
}

/** Lo escrito ya se guardó: se puede salir sin preguntar. */
export function olvidarCambios() {
  pendientes = false;
}

/** true si se puede seguir: no hay cambios o la persona aceptó descartarlos. */
export function confirmarDescartar() {
  if (pendientes && !confirm(MENSAJE)) return false;
  pendientes = false;
  return true;
}

/** Se usa una sola vez, en el Layout: cubre los enlaces, el botón Atrás y cerrar la pestaña. */
export function useProtegerSalida() {
  const bloqueo = useBlocker(({ currentLocation, nextLocation }) => pendientes && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (bloqueo.state !== "blocked") return;
    if (confirmarDescartar()) bloqueo.proceed();
    else bloqueo.reset();
  }, [bloqueo]);

  useEffect(() => {
    const alCerrar = (e: BeforeUnloadEvent) => {
      if (pendientes) e.preventDefault();
    };
    window.addEventListener("beforeunload", alCerrar);
    return () => window.removeEventListener("beforeunload", alCerrar);
  }, []);
}
