export type Slot = { day: number; hour: number; hours: number; guests: number };
export type Booking = Slot & {
  lane: number;
  id: number;
  cancelled: boolean;
  guest?: import("./contact").Guest;
};
export const initial: Slot = { day: 0, hour: 18, hours: 1, guests: 4 };
export const dates = ["Ср 16", "Чт 17", "Пт 18", "Сб 19", "Вс 20"];
export const floor = (lane: number) => (lane <= 16 ? 1 : 2);
export const lanes = (level: number) =>
  Array.from(
    { length: level === 1 ? 16 : 6 },
    (_, i) => i + (level === 1 ? 1 : 17),
  );
export const capacity = (lane: number) => (lane <= 8 ? 4 : 6);
export const price = (slot: Slot) => (slot.day < 3 ? 1200 : 1600) * slot.hours;
export function availability(lane: number, slot: Slot, bookings: Booking[]) {
  const { day, hour, hours, guests } = slot;
  if (
    !Number.isInteger(lane) ||
    lane < 1 ||
    lane > 22 ||
    !dates[day] ||
    hour < 17 ||
    hour + hours > 23 ||
    ![1, 2].includes(hours) ||
    guests < 1
  )
    return "Недоступно";
  if (guests > capacity(lane)) return "Мало мест";
  const first = lane <= 16,
    size = first ? 16 : 6,
    index = lane - (first ? 1 : 17);
  // Демо-расписание совпадает с макетом. Проверяем каждый час на одной дорожке.
  for (let t = hour; t < hour + hours; t++) {
    const free =
      day === 0 && t <= 20
        ? (first ? [8, 6, 4, 2] : [3, 2, 1, 0])[t - 17]
        : t === 22
          ? 0
          : Math.ceil(size * 0.7);
    if ((index + day * 3 + t * 2) % size >= free) return "Занято";
  }
  return bookings.some(
    (b) =>
      !b.cancelled &&
      b.lane === lane &&
      b.day === day &&
      b.hour < hour + hours &&
      hour < b.hour + b.hours,
  )
    ? "Занято"
    : null;
}
