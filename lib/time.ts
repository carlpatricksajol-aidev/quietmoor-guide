// Clock helpers. All times are minutes after midnight, 0..1439.

export function parseTime(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export function wrap(min: number): number {
  return ((min % 1440) + 1440) % 1440;
}

export function to24(min: number): string {
  const t = wrap(min);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

// "6:30 am", "10:45 pm": the way the customers of this brand read a clock.
export function to12(min: number): string {
  const t = wrap(min);
  const h24 = Math.floor(t / 60);
  const m = t % 60;
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, "0")} ${h24 < 12 ? "am" : "pm"}`;
}

// Minutes since the customer got up; a day that ends after midnight still counts forward.
export function sinceWake(t: number, wake: number): number {
  return wrap(t - wake);
}

export function dayLength(wake: number, bed: number): number {
  return wrap(bed - wake);
}

// True when the time falls between getting up and half an hour after lights out.
export function insideDay(t: number, wake: number, bed: number): boolean {
  return sinceWake(t, wake) <= dayLength(wake, bed) + 30;
}
