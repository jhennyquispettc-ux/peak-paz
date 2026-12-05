export default function CrashScreen() {
  const english = document.documentElement.lang === 'en';
  const reported = Boolean(import.meta.env.VITE_SENTRY_DSN);
  return (
    <div className="pp crash-screen" role="alert">
      <h1 className="page-title">
        {english ? 'Something went wrong' : 'Algo salió mal'}
      </h1>
      <p className="muted">
        {english
          ? reported
            ? 'We already received the report. Reload the page to continue.'
            : 'Reload the page to continue.'
          : reported
            ? 'Ya recibimos el reporte. Recarga la página para continuar.'
            : 'Recarga la página para continuar.'}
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
