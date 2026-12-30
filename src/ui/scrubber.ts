import type { Forecast } from '../weather/types';
import { byId, formatter } from './format';

export interface ScrubberEvents {
  onScrub(time: number): void;
  onNow(): void;
  onPlayToggle(): void;
  onSpeed(hoursPerSecond: number): void;
}

const HOUR = 3_600_000;

export function initScrubber(events: ScrubberEvents) {
  const slider = byId<HTMLInputElement>('time');
  const when = byId('when');
  const days = byId('days');
  const play = byId<HTMLButtonElement>('play');
  const speed = byId<HTMLSelectElement>('speed');
  let start = 0;
  let label = formatter('UTC', {});

  slider.addEventListener('input', () => events.onScrub(start + Number(slider.value) * HOUR));
  play.addEventListener('click', () => events.onPlayToggle());
  speed.addEventListener('change', () => events.onSpeed(Number(speed.value)));
  byId('now').addEventListener('click', () => events.onNow());

  return {
    setForecast(f: Forecast): void {
      start = f.times[0]!;
      const end = f.times[f.times.length - 1]!;
      slider.max = String((end - start) / HOUR);
      label = formatter(f.timezone, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const day = formatter(f.timezone, { weekday: 'short' });
      const hour = formatter(f.timezone, { hour: '2-digit', hourCycle: 'h23' });
      days.replaceChildren(
        ...f.times
          .filter((t) => Number(hour.format(t)) === 0)
          .map((t) => {
            const span = document.createElement('span');
            span.textContent = day.format(t);
            span.style.left = `${((t - start) / (end - start)) * 100}%`;
            return span;
          }),
      );
    },
    show(time: number, live: boolean, playing: boolean): void {
      slider.value = String((time - start) / HOUR);
      const text = `${label.format(time)}${live ? ' · live' : ''}`;
      when.textContent = text;
      slider.setAttribute('aria-valuetext', text);
      play.textContent = playing ? '❚❚' : '▶';
      play.setAttribute('aria-label', playing ? 'Pause timelapse' : 'Play timelapse');
    },
  };
}
