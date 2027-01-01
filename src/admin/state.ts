/** What an action of the admin panel answers. */
export interface State {
  ok?: string;
  error?: string;
  /** Mistakes, by the name of the field. */
  fields?: Record<string, string>;
}

/** Reads a form without surprises: text is trimmed, and what is missing is empty. */
export function reader(data: FormData) {
  const text = (name: string, most = 500) => {
    const value = data.get(name);
    return typeof value === "string"
      ? value.replace(/\r\n/g, "\n").trim().slice(0, most)
      : "";
  };
  return {
    text,
    on: (name: string) => data.get(name) === "on",
    /** A whole number, or undefined when there is none. */
    number: (name: string) => {
      const value = text(name, 20).replace(/[,\s]/g, "");
      return /^-?\d+$/.test(value) ? Number(value) : undefined;
    },
    decimal: (name: string) => {
      const value = text(name, 30);
      return value && Number.isFinite(Number(value)) ? Number(value) : null;
    },
    /** "Action, Comedy" or one entry per line. */
    list: (name: string, most = 2000) =>
      [
        ...new Set(
          text(name, most)
            .split(/[,\n]/)
            .map((part) => part.trim())
            .filter(Boolean),
        ),
      ].slice(0, 40),
    file: (name: string) => {
      const value = data.get(name);
      return value instanceof File && value.size ? value : undefined;
    },
  };
}

export const isEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text);

/** "Café Deluxe 2" becomes "cafe-deluxe-2". */
export const slugOf = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

/** One of a few answers. Anything else becomes the first one. */
export const one = <T extends string>(value: string, all: readonly T[]) =>
  all.find((known) => known === value) ?? all[0];
