'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es">
      <body
        style={{
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Geist, sans-serif',
          background: '#FAFAFA',
          color: '#0A0A0A',
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
        }}
      >
        <div
          style={{
            maxWidth: 420,
            padding: 28,
            border: '1px solid #E4E4E7',
            borderRadius: 12,
            background: '#FFFFFF',
            boxShadow: '0 4px 12px rgba(0,0,0,0.04)',
          }}
        >
          <h1 style={{ margin: 0, marginBottom: 8, fontSize: 20, fontWeight: 600 }}>
            Error crítico
          </h1>
          <p style={{ margin: 0, marginBottom: 16, color: '#52525B', fontSize: 14, lineHeight: 1.5 }}>
            La aplicación encontró un error que no pudo recuperarse. Reintenta o recarga la página.
          </p>
          {error.message && (
            <pre
              style={{
                fontFamily: 'ui-monospace, "SF Mono", Geist Mono, monospace',
                fontSize: 11,
                color: '#71717A',
                background: '#F4F4F5',
                padding: 10,
                borderRadius: 8,
                overflow: 'auto',
                marginBottom: 16,
                maxHeight: 120,
              }}
            >
              {error.message}
            </pre>
          )}
          <button
            onClick={() => reset()}
            style={{
              background: '#00D26A',
              color: '#0A0A0A',
              border: 'none',
              padding: '8px 16px',
              borderRadius: 8,
              fontWeight: 500,
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
