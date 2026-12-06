import * as React from 'react';
import './SeasonalSnow.css';

export function isHolidayThemeActive(date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Rome',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const day = Number(parts.find((part) => part.type === 'day')?.value);

  return month === 12 || (month === 1 && day <= 10);
}

type SeasonalSnowProps = {
  active: boolean;
};

export default function SeasonalSnow({ active }: SeasonalSnowProps): React.ReactElement | null {
  if (!active) return null;

  return (
    <div className="seasonal-snow" aria-hidden="true">
      {Array.from({ length: 18 }, (_, index) => {
        const size = 17 + (index % 4) * 6;
        const drift = index % 2 === 0 ? '34px' : '-34px';

        return (
          <svg
            key={index}
            className="seasonal-snowflake"
            viewBox="0 0 48 48"
            style={{
              left: `${(index * 37 + 5) % 96}%`,
              width: `${size}px`,
              height: `${size}px`,
              animationDelay: `${-index * 1.7}s`,
              animationDuration: `${12 + (index % 6) * 2}s`,
              opacity: 0.5 + (index % 4) * 0.12,
              color: ['#f8fdff', '#d9f3ff', '#c4eaff'][index % 3],
              '--snow-drift': drift,
              '--snow-static-top': `${(index * 29 + 4) % 92}%`,
            } as React.CSSProperties & { '--snow-drift': string; '--snow-static-top': string }}
          >
            <path d="M24 4v40M6.7 14l34.6 20M6.7 34l34.6-20M18 10l6 6 6-6M18 38l6-6 6 6M8 21l8 3-2-8M40 27l-8-3 2 8M8 27l8-3-2 8M40 21l-8 3 2-8" />
          </svg>
        );
      })}
    </div>
  );
}
