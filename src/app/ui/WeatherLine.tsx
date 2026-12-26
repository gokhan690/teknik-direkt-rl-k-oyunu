import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CatalogView } from '../../engine';

/** Hava simgeleri (çizgi). */
const ICONS: Record<string, ReactNode> = {
  clear: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
    </>
  ),
  rain: <path d="M7 14a4 4 0 0 1 .4-8 5 5 0 0 1 9.5 1.4A3.4 3.4 0 0 1 17 14M8 17l-1 3M12.5 17l-1 3M17 17l-1 3" />,
  snow: <path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />,
  heat: <path d="M10 13.5V5a2 2 0 1 1 4 0v8.5a4 4 0 1 1-4 0ZM12 9v7" />,
  wind: <path d="M3 9h11a2.5 2.5 0 1 0-2.4-3.2M3 13h15a2.5 2.5 0 1 1-2.4 3.2M3 17h7" />,
};

export function WeatherIcon({ kind, size = 18 }: { kind: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
      {ICONS[kind]}
    </svg>
  );
}

interface Props {
  weather: number;
  video: boolean;
  catalog: CatalogView;
  /** Canlı maçta kısa yazılır; maç öncesinde etkisi cümleyle anlatılır. */
  brief?: boolean;
}

/** Maçın havası ve oyuna etkisi; video hakem varsa o da yazılır. Etki iki takıma da aynıdır. */
export function WeatherLine({ weather, video, catalog, brief = false }: Props) {
  const { t } = useTranslation();
  const kind = catalog.weathers[weather] ?? 'clear';
  return (
    <p className="flex min-w-0 items-center gap-2 text-[13px] leading-snug" data-testid="match-weather" data-weather={kind}>
      <WeatherIcon kind={kind} />
      <span className="min-w-0 flex-1">
        <span className="font-semibold">{t(`match.weather.${kind}.name`)}</span>
        <span className="text-muted"> · {t(`match.weather.${kind}.${brief ? 'short' : 'hint'}`)}</span>
        {video && <span className="text-muted"> · {t(brief ? 'match.video' : 'match.videoHint')}</span>}
      </span>
    </p>
  );
}
