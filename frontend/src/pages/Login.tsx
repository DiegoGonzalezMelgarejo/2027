import { useState } from "react";
import { useAuth } from "../auth";
import { Aviso, useAccion } from "../components/ui";
import { Cruz } from "../components/Layout";

export default function Login() {
  const { ingresar } = useAuth();
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const { error, ocupado, ejecutar } = useAccion();

  return (
    <div className="login">
      <form
        className="tarjeta login-caja"
        onSubmit={(e) => {
          e.preventDefault();
          ejecutar(() => ingresar(usuario.trim(), clave));
        }}
      >
        <div className="marca grande"><Cruz /> Catequesis 2027</div>
        <p className="tenue">Ingrese con su usuario de la parroquia.</p>
        <label className="campo">
          <span>Usuario</span>
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoFocus autoComplete="username" required />
        </label>
        <label className="campo">
          <span>Clave</span>
          <input type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" required />
        </label>
        <Aviso>{error && (error.startsWith("Error 401") ? "Usuario o clave incorrectos" : error)}</Aviso>
        <button type="submit" disabled={ocupado}>{ocupado ? "Ingresando…" : "Ingresar"}</button>
      </form>
    </div>
  );
}
