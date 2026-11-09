// Public calendar dates and labels consistently use WIB, independent of browser timezone.
const dayFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormatter = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false });
export function groupAvailabilitySlots(slots, range) {
  const groups = new Map();
  const lower = new Date(`${range.start}T00:00:00+07:00`).getTime();
  const upper = new Date(`${range.end}T00:00:00+07:00`).getTime();
  for (const [index, slot] of slots.entries()) {
    const start = new Date(slot.startsAt).getTime();
    const end = new Date(slot.endsAt).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new Error('Invalid slot');
    if (start >= upper || end <= lower) continue;
    const firstDay = dayFormatter.format(new Date(Math.max(start, lower)));
    for (let day = new Date(`${firstDay}T00:00:00+07:00`).getTime(); day < Math.min(end, upper); day += 86400000) {
      const key = dayFormatter.format(new Date(day));
      if (!groups.has(key)) groups.set(key, { day: new Date(`${key}T00:00:00`), events: [] });
      groups.get(key).events.push({ id: `${index}-${key}`, name: slot.status === 'BOOKED' ? 'Sudah dipesan' : 'Diblokir / pemeliharaan', datetime: slot.startsAt,
        time: `${timeFormatter.format(new Date(Math.max(start, day)))} – ${end >= day + 86400000 ? '24.00' : timeFormatter.format(new Date(end))}` });
    }
  }
  return [...groups.values()];
}
