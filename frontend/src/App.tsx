import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "./auth";
import { PeriodoProvider } from "./periodo";
import type { Rol } from "./types";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Inicio from "./pages/Inicio";
import Periodos from "./pages/Periodos";
import Sacramentos from "./pages/Sacramentos";
import Requisitos from "./pages/Requisitos";
import Conceptos from "./pages/Conceptos";
import Grupos from "./pages/Grupos";
import Catequistas from "./pages/Catequistas";
import Usuarios from "./pages/Usuarios";
import Alumnos, { FichaAlumno } from "./pages/Alumnos";
import Familias, { FichaFamilia } from "./pages/Familias";
import Inscripciones, { DetalleInscripcion } from "./pages/Inscripciones";
import Asistencia from "./pages/Asistencia";
import Trabajos from "./pages/Trabajos";
import Pagos from "./pages/Pagos";
import Aptitud from "./pages/Aptitud";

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
