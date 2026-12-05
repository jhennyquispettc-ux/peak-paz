export default function CrashScreen() {
  const english = document.documentElement.lang === 'en';
  return (
    <div className="pp crash-screen" role="alert">
      <h1 className="page-title">
        {english ? 'Something went wrong' : 'Algo salió mal'}
      </h1>
      <p className="muted">
        {english
          ? 'We already received the report. Reload the page to continue.'
          : 'Ya recibimos el reporte. Recarga la página para continuar.'}
      </p>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => window.location.reload()}
      >
        {english ? 'Reload' : 'Recargar'}
      </button>
    </div>
  );
}
