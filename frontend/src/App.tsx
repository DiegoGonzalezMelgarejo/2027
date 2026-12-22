import { lazy, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "./auth";
import { PeriodoProvider } from "./periodo";
import type { Rol } from "./types";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Inicio from "./pages/Inicio";
import { pantallas } from "./rutas";

const Inscripciones = lazy(pantallas.inscripciones);
const DetalleInscripcion = lazy(() => pantallas.inscripciones().then((m) => ({ default: m.DetalleInscripcion })));
const Asistencia = lazy(pantallas.asistencia);
const Trabajos = lazy(pantallas.trabajos);
const Pagos = lazy(pantallas.pagos);
const Aptitud = lazy(pantallas.aptitud);
const Alumnos = lazy(pantallas.alumnos);
const FichaAlumno = lazy(() => pantallas.alumnos().then((m) => ({ default: m.FichaAlumno })));
const Familias = lazy(pantallas.familias);
const FichaFamilia = lazy(() => pantallas.familias().then((m) => ({ default: m.FichaFamilia })));
const Catequistas = lazy(pantallas.catequistas);
const Usuarios = lazy(pantallas.usuarios);
const Periodos = lazy(pantallas.periodos);
const Sacramentos = lazy(pantallas.sacramentos);
const Grupos = lazy(pantallas.grupos);
const Requisitos = lazy(pantallas.requisitos);
const Conceptos = lazy(pantallas.conceptos);

const C: Rol = "COORDINADOR", S: Rol = "SECRETARIA", K: Rol = "CATEQUISTA";

/** Muestra la pantalla solo a los roles indicados; el resto vuelve al inicio. */
function Solo({ roles, children }: { roles: Rol[]; children: ReactNode }) {
  const { puede } = useAuth();
  return puede(...roles) ? <>{children}</> : <Navigate to="/" replace />;
}

export default function App() {
  const { sesion } = useAuth();
  if (!sesion) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }
  return (
    <PeriodoProvider key={sesion.usuario}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Inicio />} />
          <Route path="inscripciones" element={<Solo roles={[C, S]}><Inscripciones /></Solo>} />
          <Route path="inscripciones/:id" element={<Solo roles={[C, S]}><DetalleInscripcion /></Solo>} />
          <Route path="asistencia" element={<Solo roles={[C, K]}><Asistencia /></Solo>} />
          <Route path="trabajos" element={<Solo roles={[C, K]}><Trabajos /></Solo>} />
          <Route path="pagos" element={<Solo roles={[C, S]}><Pagos /></Solo>} />
          <Route path="aptitud" element={<Aptitud />} />
          <Route path="alumnos" element={<Solo roles={[C, S]}><Alumnos /></Solo>} />
          <Route path="alumnos/:id" element={<Solo roles={[C, S]}><FichaAlumno /></Solo>} />
          <Route path="familias" element={<Solo roles={[C, S]}><Familias /></Solo>} />
          <Route path="familias/:id" element={<Solo roles={[C, S]}><FichaFamilia /></Solo>} />
          <Route path="catequistas" element={<Solo roles={[C]}><Catequistas /></Solo>} />
          <Route path="usuarios" element={<Solo roles={[C]}><Usuarios /></Solo>} />
          <Route path="periodos" element={<Solo roles={[C]}><Periodos /></Solo>} />
          <Route path="sacramentos" element={<Solo roles={[C]}><Sacramentos /></Solo>} />
          <Route path="grupos" element={<Solo roles={[C]}><Grupos /></Solo>} />
          <Route path="requisitos" element={<Solo roles={[C]}><Requisitos /></Solo>} />
          <Route path="conceptos" element={<Solo roles={[C]}><Conceptos /></Solo>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </PeriodoProvider>
  );
}
