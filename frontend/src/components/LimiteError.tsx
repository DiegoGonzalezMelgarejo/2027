import { Component, type ReactNode } from "react";

/** Si una pantalla falla o no termina de descargarse, muestra cómo seguir en vez de quedar en blanco. */
export class LimiteError extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };

  static getDerivedStateFromError() {
    return { fallo: true };
  }

  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <div className="tarjeta" role="alert">
        <h1>No se pudo abrir esta pantalla</h1>
        <p className="tenue">Revise la conexión a internet. También puede haber una versión nueva de la aplicación: al recargar se actualiza.</p>
        <button onClick={() => location.reload()}>Recargar</button>
      </div>
    );
  }
}
