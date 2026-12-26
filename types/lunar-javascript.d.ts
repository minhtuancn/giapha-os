declare module "lunar-javascript" {
  export class Solar {
    static fromYmd(year: number, month: number, day: number): Solar;
    static fromDate(date: Date): Solar;
    getLunar(): Lunar;
    getYear(): number;
    getMonth(): number;
    getDay(): number;
    getWeek(): number;
    getWeekInChinese(): string;
    toString(): string;
    toFullString(): string;
  }
  export class Lunar {
    getJieQiTable(): Record<string, Solar>;
    static fromYmd(year: number, month: number, day: number): Lunar;
    getDay(): number;
    /** Returns negative value when this is a leap month (e.g. -3 = leap 3rd month) */
    getMonth(): number;
    getYear(): number;
    isLeap(): boolean;
    getDayInChinese(): string;
    getMonthInChinese(): string;
    getYearInChinese(): string;
    getYearInGanZhi(): string;
    getMonthInGanZhi(): string;
    getDayInGanZhi(): string;
    getSolar(): Solar;
    toString(): string;
  }
  export class LunarYear {
    static fromYear(year: number): LunarYear;
    getGanZhi(): string;
  }
}
