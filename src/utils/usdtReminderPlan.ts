// Una sola hora por fecha local. Se conserva aunque se cierre la app o se
// desactive y reactive el recordatorio después de haberlo recibido.
const START = 11 * 60;
const END = 14 * 60;
const DAYS = 60;

export function usdtReminderPlan(
  now: Date,
  previous: Record<string, number>,
  skipToday: boolean,
  random = Math.random,
) {
  const minutes: Record<string, number> = {};
  const dates: Date[] = [];
  for (let i = 0; i < DAYS; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12);
    const key = [day.getFullYear(), day.getMonth() + 1, day.getDate()].join('-');
    const first = i === 0 ? Math.max(START, now.getHours() * 60 + now.getMinutes() + 1) : START;
    let minute = previous[key];
    if (i === 0 && skipToday) minute = -1;
    if (minute !== -1 && !(Number.isInteger(minute) && minute >= START && minute < END)) {
      minute = first >= END ? -1 : first + Math.floor(random() * (END - first));
    }
    minutes[key] = minute;
    if (minute < first) continue;
    day.setHours(0, minute, 0, 0);
    dates.push(day);
  }
  return { minutes, dates };
}
