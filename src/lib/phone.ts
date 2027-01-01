const digits = (text: string) => text.replace(/[\s()-]/g, "");

/** Sri Lankan mobile numbers, however people write them. */
export const isMobile = (text: string) => /^(?:\+94|0094|0)7\d{8}$/.test(digits(text));

/** "+94712345678", so that the same number is found again. */
export const plainPhone = (text: string) =>
  digits(text).replace(/^(?:0094|0)(?=\d{9}$)/, "+94");
