export function GlobalFooter() {
  return (
    <footer className="mt-16 w-full border-t border-[#111111] bg-[#F4F4F4]">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 py-6 md:flex-row md:items-center md:px-8">
        <p className="font-mono text-xs font-medium tracking-wide text-[#111111]">
          &copy; 2026 TIENDAS URBAN STYLE S.A. &mdash; SIMULACIÓN ACADÉMICA CON
          DATOS FICTICIOS (TLS 1.3 / PCI-DSS)
        </p>
        <p className="font-mono text-[11px] uppercase tracking-wider text-[#555555]">
          ALCANCE SPRINT 1 &middot; BASE DE DATOS CENTRALIZADA (35 SUCURSALES)
        </p>
      </div>
    </footer>
  );
}
