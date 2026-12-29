/** Opens the route to a grave in the map app of the device. */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** Shows a point in the map app of the device. */
export function mapUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

/** Opens the nearest 360 picture of Google. Its pictures may be looked at there, not copied. */
export function streetViewUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
}

/** 2026-04-05 as 05/04/2026, whatever the language: how dates are written across the app. */
export function formatDay(day: string): string {
  return day.split("-").reverse().join("/");
}
