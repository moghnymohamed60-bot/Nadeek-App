/** The longest booking the club accepts, in hours. */
export const MAX_HOURS = 5;

/**
 * A booking is one unbroken run of hours. A tap next to the run makes it longer, a tap on its end makes it
 * shorter, and a tap anywhere else starts again from that hour.
 */
export function toggleHour(selected: number[], hour: number): number[] {
  if (selected.length === 0) return [hour];
  const first = selected[0]!;
  const last = selected[selected.length - 1]!;
  if (hour === first) return selected.slice(1);
  if (selected.includes(hour)) return selected.filter((h) => h < hour);
  if (selected.length >= MAX_HOURS) return [hour];
  if (hour === last + 1) return [...selected, hour];
  if (hour === first - 1) return [hour, ...selected];
  return [hour];
}

/** "3–4 PM", "11 AM – 1 PM" */
export function hourRange(start: number, count: number) {
  const part = (h: number) => (h % 24 < 12 ? 'AM' : 'PM');
  const clock = (h: number) => h % 12 || 12;
  const end = start + count;
  return part(start) === part(end) ? `${clock(start)}–${clock(end)} ${part(end)}` : `${clock(start)} ${part(start)} – ${clock(end)} ${part(end)}`;
}
