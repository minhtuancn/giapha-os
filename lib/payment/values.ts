import { bankName, isAccount } from "@/lib/pay/vietqr";

/** Where the operator receives money, and whom to ask about it. */
export interface Receiver {
  bankBin: string;
  bankAccount: string;
  bankHolder: string;
  contact: string;
}

export const SUPPORT_AMOUNTS = [50_000, 100_000, 200_000, 500_000];
export const LEAST_SUPPORT = 10_000;
export const MOST_SUPPORT = 100_000_000;

const text = (value: unknown, longest: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, longest) : "");

/** The account as entered; null when it is no account. All fields empty close it. */
export function readReceiver(input: Partial<Record<keyof Receiver, unknown>>): Receiver | null {
  const receiver = {
    bankBin: text(input.bankBin, 6),
    bankAccount: text(input.bankAccount, 30).replace(/[\s.-]/g, ""),
    bankHolder: text(input.bankHolder, 80),
    contact: text(input.contact, 120),
  };
  const closed = !receiver.bankBin && !receiver.bankAccount;
  return closed || (bankName(receiver.bankBin) && isAccount(receiver.bankAccount) && receiver.bankHolder) ? receiver : null;
}

export interface Support {
  amount: number;
  note: string;
  /** As it stands in the list of supporters; empty for whoever wants no mention. */
  name: string;
}
export function readSupport(input: Record<string, unknown>): Support | null {
  const amount = Number(input.amount);
  if (!Number.isInteger(amount) || amount < LEAST_SUPPORT || amount > MOST_SUPPORT) return null;
  return { amount, note: text(input.note, 200), name: text(input.name, 80) };
}

/** The words of the transfer, by which it is found in the bank account. */
export const transferWords = (orderRef: string) => `GTS ${orderRef.slice(0, 8).toUpperCase()}`;
export const receiptNumber = (orderRef: string, paidAt: string) => `${new Date(paidAt).getUTCFullYear()}-${orderRef.slice(0, 8).toUpperCase()}`;

/** A line of a CSV file; a cell a spreadsheet would run as a formula is made text. */
export const csvLine = (cells: Array<string | number>) =>
  cells
    .map((cell) => {
      const safe = typeof cell === "string" && /^[=+\-@\t\r]/.test(cell) ? `'${cell}` : String(cell);
      return `"${safe.replace(/"/g, '""')}"`;
    })
    .join(",");
