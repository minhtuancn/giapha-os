export const money = (amount: number, currency = "VND") =>
  // Yuan are kept in fen.
  new Intl.NumberFormat("vi-VN", { style: "currency", currency }).format(currency === "CNY" ? amount / 100 : amount);
