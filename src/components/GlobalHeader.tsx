import type { ChannelId } from '../domain/soipTypes';

interface GlobalHeaderProps {
  activeChannel: ChannelId;
  onSelectChannel: (channel: ChannelId) => void;
  lastSyncLatencyMs: number;
  lastSyncLabel: string;
}

const CHANNEL_TABS: Array<{ id: ChannelId; label: string; huTag: string }> = [
  { id: 'ecommerce', label: 'Tienda Web E-commerce', huTag: 'HU-6 · HU-2' },
  { id: 'pos', label: 'Caja POS — Consulta Inter-Sucursal', huTag: 'HU-1' },
];

export function GlobalHeader({
  activeChannel,
  onSelectChannel,
  lastSyncLatencyMs,
  lastSyncLabel,
}: GlobalHeaderProps) {
  const latencySeconds = (lastSyncLatencyMs / 1000).toFixed(1);

  return (
    <header className="w-full border-b border-[#111111] bg-white">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 xl:flex-nowrap xl:gap-6 xl:px-8">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectChannel('ecommerce');
          }}
          className="font-display text-xl font-bold tracking-[0.14em] text-[#CC0000] uppercase whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
        >
          URBAN STYLE
        </a>

        {/* Zone 2: 2-Channel Sprint 1 Switcher */}
        <nav
          aria-label="Canales del Sistema Omnicanal SOIP"
          className="flex flex-wrap items-center gap-2 xl:flex-nowrap"
        >
          {CHANNEL_TABS.map((tab) => {
            const isActive = activeChannel === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectChannel(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`border border-[#111111] px-3 py-2 text-xs font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                  isActive
                    ? 'bg-[#111111] text-white'
                    : 'bg-white text-[#111111] hover:bg-[#F4F4F4]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                    isActive ? 'text-neutral-200' : 'text-[#555555]'
                  }`}
                >
                  ({tab.huTag})
                </span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Bidirectional Cloud Sync Indicator (<= 2s) */}
        <div
          aria-live="polite"
          className="flex items-center border border-[#111111] bg-[#F4F4F4] px-3 py-2 text-[11px] whitespace-nowrap shrink-0"
        >
          <span className="font-mono font-medium text-[#111111] tabular-nums">
            SYNC NUBE &le; 2s ({latencySeconds}s) &middot; {lastSyncLabel}
          </span>
        </div>
      </div>
    </header>
  );
}
