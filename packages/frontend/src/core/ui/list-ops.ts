/** Immutable list helpers for the editor. */

export function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function replace<T>(list: T[], index: number, item: T): T[] {
  return list.map((x, i) => (i === index ? item : x));
}

export function remove<T>(list: T[], index: number): T[] {
  return list.filter((_, i) => i !== index);
}

export const newKey = (): string => Math.random().toString(36).slice(2, 10);
