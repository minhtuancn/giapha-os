import { Solar } from "lunar-javascript";

// Keep getCanChiDay — this is unique (day-level calculation)
export function getCanChiDay(solarDate: Date): string {
  const daysSince1900 = Math.floor((solarDate.getTime() - new Date(1900, 0, 1).getTime()) / 86400000);
  const stems = ['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'];
  const branches = ['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];
  return `${stems[((daysSince1900 % 10) + 10) % 10]} ${branches[((daysSince1900 % 12) + 12) % 12]}`;
}

// Keep getHoangDaoDay — this is unique (day-level check)
export function getHoangDaoDay(solarDate: Date): boolean {
  const days = Math.floor((solarDate.getTime() - new Date(1900, 0, 1).getTime()) / 86400000);
  const branch = ((days % 12) + 12) % 12;
  return [2, 6, 9].includes(branch);
}

// Reuse logic for getLunarDate
export function getLunarDate(solarDate: Date): { day: number; month: number; year: number; isLeap: boolean; canChiYear: string } {
  const solar = Solar.fromYmd(solarDate.getFullYear(), solarDate.getMonth() + 1, solarDate.getDate());
  const lunar = solar.getLunar();
  const stems = ['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'];
  const branches = ['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];

  // Note: lunar.getYearInGanZhi() returns Chinese characters, which are handled in dateHelpers.
  // Here we reconstruct Vietnamese CanChi for consistency with old behavior if needed.
  return {
    day: lunar.getDay(),
    month: Math.abs(lunar.getMonth()),
    year: lunar.getYear(),
    isLeap: lunar.getMonth() < 0,
    canChiYear: `${stems[(lunar.getYear() - 4) % 10]} ${branches[(lunar.getYear() - 4) % 12]}`,
  };
}
