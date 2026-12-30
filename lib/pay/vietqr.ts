/** Banks a VietQR code can pay to, by the number NAPAS gave them; the usual ones first. */
export const BANKS = [
  ["970436", "Vietcombank"], ["970415", "VietinBank"], ["970418", "BIDV"], ["970405", "Agribank"], ["970407", "Techcombank"], ["970422", "MB Bank"],
  ["970416", "ACB"], ["970432", "VPBank"], ["970423", "TPBank"], ["970403", "Sacombank"], ["970437", "HDBank"], ["970441", "VIB"], ["970443", "SHB"],
  ["970449", "LPBank"], ["970448", "OCB"], ["970426", "MSB"], ["970431", "Eximbank"], ["970440", "SeABank"], ["970429", "SCB"], ["970428", "Nam A Bank"],
  ["970409", "Bac A Bank"], ["970412", "PVcomBank"], ["970425", "ABBANK"], ["970427", "VietABank"], ["970433", "VietBank"], ["970419", "NCB"],
  ["970438", "BaoViet Bank"], ["970452", "KienlongBank"], ["970454", "BVBank"], ["970430", "PGBank"], ["970400", "Saigonbank"], ["970446", "Co-opBank"],
] as const;

export const bankName = (bin: string): string | null => BANKS.find(([number]) => number === bin)?.[1] ?? null;
export const isAccount = (value: string) => /^[0-9A-Za-z]{4,19}$/.test(value);

/** A field of an EMV code: its number, its length, what it holds. */
const field = (id: string, value: string) => `${id}${String(value.length).padStart(2, "0")}${value}`;

/** CRC-16/CCITT-FALSE, which closes every EMV code. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** What bank apps in Viet Nam accept as the words of a transfer. */
export const transferNote = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^A-Za-z0-9 ]+/g, " ").replace(/ +/g, " ").trim().slice(0, 25).trim();

/** The text of a VietQR code: any bank app reads it and fills in the transfer. Made here, no service learns of it. */
export function vietQr({ bin, account, amount, note }: { bin: string; account: string; amount: number; note: string }): string {
  const words = transferNote(note);
  const text = [
    field("00", "01"),
    field("01", amount > 0 ? "12" : "11"),
    field("38", field("00", "A000000727") + field("01", field("00", bin) + field("01", account)) + field("02", "QRIBFTTA")),
    field("53", "704"),
    amount > 0 ? field("54", String(Math.round(amount))) : "",
    field("58", "VN"),
    words ? field("62", field("08", words)) : "",
    "6304",
  ].join("");
  return text + crc16(text);
}
