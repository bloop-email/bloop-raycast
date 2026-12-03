import type { Email } from "./types";

/** "Ada Lovelace <ada@example.com>" → its name and address. A bare address is its own name. */
export function parseAddress(text: string): { name: string; address: string } {
  const match = text.match(/^\s*"?(.*?)"?\s*<([^>]+)>\s*$/);
  if (!match) return { name: text.trim(), address: text.trim() };
  return { name: match[1].trim() || match[2], address: match[2].trim() };
}

/** A date as Bloop reads one: local time, to the minute, no milliseconds. */
export function stamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** "14:03" today, "Mon" this week, "5 Nov" this year, "5 Nov 2024" before. */
export function shortWhen(iso: string): string {
  const date = new Date(iso);
  const days = (startOfDay(new Date()).getTime() - startOfDay(date).getTime()) / 86_400_000;
  if (days < 1) return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (days < 7) return date.toLocaleDateString(undefined, { weekday: "short" });
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: sameYear ? undefined : "numeric" });
}

export function longWhen(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" });
}

/** Emails grouped Today, Yesterday, This Week, Earlier, keeping their order. Empty groups are left out. */
export function byDay(emails: Email[]): { title: string; emails: Email[] }[] {
  const today = startOfDay(new Date()).getTime();
  const titles = ["Today", "Yesterday", "This Week", "Earlier"];
  const groups = titles.map((title) => ({ title, emails: [] as Email[] }));
  for (const email of emails) {
    const days = (today - startOfDay(new Date(email.date)).getTime()) / 86_400_000;
    groups[days < 1 ? 0 : days < 2 ? 1 : days < 7 ? 2 : 3].emails.push(email);
  }
  return groups.filter((group) => group.emails.length > 0);
}

/** "Re: Notes", without stacking another "Re:". */
export function prefixed(prefix: "Re" | "Fwd", subject: string): string {
  const pattern = prefix === "Re" ? /^re:/i : /^(fwd?|fw):/i;
  return pattern.test(subject.trim()) ? subject : `${prefix}: ${subject}`;
}

/** The times Snooze offers, in the person's own time zone. */
export function snoozeTimes(now = new Date()): { title: string; date: Date }[] {
  const at = (days: number, hour: number) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour);
    return date;
  };
  const laterToday = new Date(now.getTime() + 3 * 3_600_000);
  laterToday.setMinutes(0, 0, 0);
  const saturday = (6 - now.getDay() + 7) % 7 || 7;
  const monday = (1 - now.getDay() + 7) % 7 || 7;
  const times = [
    { title: "Tomorrow", date: at(1, 9) },
    { title: "This Weekend", date: at(saturday, 9) },
    { title: "Next Week", date: at(monday, 9) },
  ];
  // Later today only while there's still a later today.
  if (laterToday.getDate() === now.getDate() && laterToday.getHours() <= 21) {
    times.unshift({ title: "Later Today", date: laterToday });
  }
  return times;
}
