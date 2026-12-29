import sharp from "sharp";
import { isDay, isWholeView, readPhotoFacts } from "@/lib/photos/facts";
import { preparePhoto } from "@/lib/photos/prepare";

const blank = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: "#557755" } });
const bytes = (buffer: Buffer) => new Uint8Array(buffer).buffer;
const GPS = { GPSLatitudeRef: "N", GPSLatitude: "20/1 12/1 3042/100", GPSLongitudeRef: "E", GPSLongitude: "106/1 11/1 600/100" };
const xmpOf = (rest: string) => `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:GPano="http://ns.google.com/photos/1.0/panorama/" GPano:ProjectionType="equirectangular" ${rest}/></rdf:RDF></x:xmpmeta>`;

test("the place and the day are read from what the camera wrote", async () => {
  const photo = await blank(40, 30).jpeg().withExif({ IFD2: { DateTimeOriginal: "2026:04:05 08:30:00" }, IFD3: GPS }).toBuffer();
  expect(readPhotoFacts(bytes(photo))).toEqual({ at: { lat: 20.20845, lng: 106.185 }, takenOn: "2026-04-05", panorama: null });

  const south = await blank(40, 30).jpeg().withExif({ IFD3: { ...GPS, GPSLatitudeRef: "S", GPSLongitudeRef: "W" } }).toBuffer();
  expect(readPhotoFacts(bytes(south)).at).toEqual({ lat: -20.20845, lng: -106.185 });
});

test("a photo that says nothing, or says it wrongly, has no facts", async () => {
  const none = { at: null, takenOn: null, panorama: null };
  expect(readPhotoFacts(bytes(await blank(40, 30).jpeg().toBuffer()))).toEqual(none);
  expect(readPhotoFacts(bytes(await blank(40, 30).png().toBuffer()))).toEqual(none);
  expect(readPhotoFacts(new ArrayBuffer(0))).toEqual(none);
  const zeros = await blank(40, 30).jpeg().withExif({ IFD3: { ...GPS, GPSLatitude: "0/1 0/1 0/1", GPSLongitude: "0/1 0/1 0/1" } }).toBuffer();
  expect(readPhotoFacts(bytes(zeros)).at).toBeNull();
  const whole = await blank(40, 30).jpeg().withExif({ IFD3: GPS }).toBuffer();
  // Cut off anywhere, or with wrong bytes, it must not throw.
  for (let end = 0; end < 400; end += 3) expect(() => readPhotoFacts(bytes(whole.subarray(0, end)))).not.toThrow();
  for (let at = 20; at < 300; at++) {
    const broken = Buffer.from(whole);
    broken[at] = 0xff;
    expect(() => readPhotoFacts(bytes(broken))).not.toThrow();
  }
});

test("days and the shape of a whole view", () => {
  expect(isDay("2026-04-05")).toBe(true);
  expect(["2026-02-30", "3000-01-01", "0000-00-00", "5/4/2026", null].map(isDay)).toEqual([false, false, false, false, false]);
  expect([isWholeView(8000, 4000), isWholeView(5376, 2688), isWholeView(4000, 3000), isWholeView(0, 0)]).toEqual([true, true, false, false]);
});

test("a stored photo stands upright and no longer says where it was taken", async () => {
  // Held sideways, as phones store them.
  const photo = await blank(300, 200).jpeg().withExif({ IFD3: GPS }).withMetadata({ orientation: 6 }).toBuffer();
  const stored = await preparePhoto(photo, false);
  expect(stored).toMatchObject({ width: 200, height: 300 });
  const { exif, orientation } = await sharp((stored as { data: Buffer }).data).metadata();
  expect([exif, orientation]).toEqual([undefined, undefined]);
  expect(await preparePhoto(await blank(4000, 1000).jpeg().toBuffer(), false)).toMatchObject({ width: 2000, height: 500 });
  expect(await preparePhoto(Buffer.from("<svg onload='alert(1)'>"), false)).toBe("unreadable");
});

test("a 360 photo is kept whole, and a part of one is set into the whole", async () => {
  expect(await preparePhoto(await blank(1000, 500).jpeg().toBuffer(), true)).toMatchObject({ width: 1000, height: 500 });
  expect(await preparePhoto(await blank(1000, 700).jpeg().toBuffer(), true)).toBe("notWhole");
  const part = await blank(600, 200).jpeg().withXmp(xmpOf('GPano:FullPanoWidthPixels="1200" GPano:FullPanoHeightPixels="600" GPano:CroppedAreaLeftPixels="300" GPano:CroppedAreaTopPixels="200"')).toBuffer();
  expect(readPhotoFacts(bytes(part)).panorama).toEqual({ fullWidth: 1200, fullHeight: 600, left: 300, top: 200 });
  expect(await preparePhoto(part, true)).toMatchObject({ width: 1200, height: 600 });
  const tooFar = await blank(600, 200).jpeg().withXmp(xmpOf('GPano:FullPanoWidthPixels="1200" GPano:FullPanoHeightPixels="600" GPano:CroppedAreaLeftPixels="900"')).toBuffer();
  expect(await preparePhoto(tooFar, true)).toBe("notWhole");
});
