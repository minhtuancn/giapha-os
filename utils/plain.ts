/** Without accents and capitals, so that names are found however they are typed. */
export const toPlain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

/** A sentence may begin with a word that is written small elsewhere. */
export const sentence = (text: string) => text.charAt(0).toLocaleUpperCase("vi") + text.slice(1);
