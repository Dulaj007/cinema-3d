/** Sri Lankan mobile numbers, however people write them. */
export const isMobile = (text: string) =>
  /^(?:\+94|0094|0)7\d{8}$/.test(text.replace(/[\s()-]/g, ""));
