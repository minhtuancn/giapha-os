/** Taking apart an address in one line: "Thôn Đông, Xã Giao Thủy, Tỉnh Ninh Bình". */

const CURRENT = /^(tỉnh|thành phố|xã|phường|đặc khu) /i;
const ANY = /^(tỉnh|thành phố|xã|phường|đặc khu|thị trấn|thị xã|huyện|quận) /i;

const partsOf = (address: string) => address.split(",").map((part) => part.trim()).filter(Boolean);

/** The hamlet or house number in front of the commune and province. */
export function detailOf(address: string): string {
  const parts = partsOf(address);
  while (parts.length && CURRENT.test(parts[parts.length - 1])) parts.pop();
  return parts.join(", ");
}

/** The address from its commune on, or all of it when it names none. */
export function communeOf(address: string): string {
  const parts = partsOf(address);
  const at = parts.findIndex((part) => ANY.test(part));
  return at > 0 ? parts.slice(at).join(", ") : address;
}
