/** Opens the route to a grave in the map app of the device. */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** Shows a point in the map app of the device. */
export function mapUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

/** 2026-04-05 as 05/04/2026, whatever the language: how dates are written across the app. */
export function formatDay(day: string): string {
  return day.split("-").reverse().join("/");
}
