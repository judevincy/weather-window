import { searchCities } from '../weather/client';
import type { Location } from '../weather/types';
import { byId } from './format';

/** Debounced city autocomplete with keyboard support. */
export function initSearch(onPick: (loc: Location) => void): void {
  const input = byId<HTMLInputElement>('search');
  const list = byId<HTMLUListElement>('results');
  let results: (Location & { detail: string })[] = [];
  let active = 0;
  let timer: number | undefined;
  let request: AbortController | undefined;

  const close = (): void => {
    window.clearTimeout(timer);
    request?.abort();
    results = [];
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  };

  const pick = (i: number): void => {
    const r = results[i];
    if (!r) return;
    onPick({ lat: r.lat, lon: r.lon, name: r.name });
    input.value = '';
    close();
    input.blur();
  };

  const message = (text: string): void => {
    const li = document.createElement('li');
    li.textContent = text;
    list.replaceChildren(li);
    list.hidden = false;
  };

  const draw = (): void => {
    list.replaceChildren(
      ...results.map((r, i) => {
        const li = document.createElement('li');
        li.role = 'option';
        li.setAttribute('aria-selected', String(i === active));
        li.textContent = r.name;
        const small = document.createElement('small');
        small.textContent = r.detail;
        li.append(small);
        li.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          pick(i);
        });
        return li;
      }),
    );
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };

  input.addEventListener('input', () => {
    const query = input.value.trim();
    if (query.length < 2) return close();
    window.clearTimeout(timer);
    timer = window.setTimeout(async () => {
      request?.abort();
      const current = (request = new AbortController());
      try {
        const found = await searchCities(query, current.signal);
        if (current !== request || current.signal.aborted) return;
        results = found;
        active = 0;
        if (results.length) draw();
        else message('No matches');
      } catch {
        if (!current.signal.aborted) message('Search unavailable (offline?)');
      }
    }, 250);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      close();
      input.blur();
    } else if (e.key === 'Enter') {
      pick(active);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && results.length) {
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      draw();
    }
  });
  input.addEventListener('blur', close);
}
