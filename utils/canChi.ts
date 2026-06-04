import { Solar } from 'lunar-javascript';

export const HEAVENLY_STEMS = ['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'];
export const EARTHLY_BRANCHES = ['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];

export function getCanChiYear(lunarYear: number): string {
  const stem = HEAVENLY_STEMS[(lunarYear - 4) % 10];
  const branch = EARTHLY_BRANCHES[(lunarYear - 4) % 12];
  return `${stem} ${branch}`;
}

export function getCanChiDay(solarDate: Date): string {
  const daysSince1900 = Math.floor((solarDate.getTime() - new Date(1900, 0, 1).getTime()) / 86400000);
  const stem = HEAVENLY_STEMS[((daysSince1900 % 10) + 10) % 10];
  const branch = EARTHLY_BRANCHES[((daysSince1900 % 12) + 12) % 12];
  return `${stem} ${branch}`;
}

export function getHoangDaoDay(solarDate: Date): boolean {
  const days = Math.floor((solarDate.getTime() - new Date(1900, 0, 1).getTime()) / 86400000);
  const branch = ((days % 12) + 12) % 12;
  return [2, 6, 9].includes(branch); // Dần, Ngọ, Thân = Hoàng Đạo
}

export function getLunarDate(solarDate: Date): { day: number; month: number; year: number; isLeap: boolean; canChiYear: string } {
  try {
    const solar = Solar.fromYmd(
      solarDate.getFullYear(),
      solarDate.getMonth() + 1,
      solarDate.getDate(),
    );
    const lunar = solar.getLunar();
    return {
      day: lunar.getDay(),
      month: Math.abs(lunar.getMonth()),
      year: lunar.getYear(),
      isLeap: lunar.getMonth() < 0,
      canChiYear: getCanChiYear(lunar.getYear()),
    };
  } catch (e) {
    return { day: 0, month: 0, year: 0, isLeap: false, canChiYear: '' };
  }
}
