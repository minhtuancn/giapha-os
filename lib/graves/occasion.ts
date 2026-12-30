import { solarToLunar } from "@/lib/calendar/lunar";
import { thanhMinh } from "@/lib/calendar/thanhMinh";
import type { Occasion } from "./visit";

/** The occasion a visitor most likely comes for. `today` is the day in Viet Nam. */
export function occasionOf({ anniversaryIn, diedOn, martyr }: { anniversaryIn: number | null; diedOn: Date | null; martyr: boolean }, today: Date): Occasion {
  const days = (to: Date) => Math.round((to.getTime() - today.getTime()) / 86_400_000);
  // The hundredth day ends the first mourning.
  if (diedOn && days(diedOn) <= 0 && days(diedOn) >= -100) return "mourning";
  if (anniversaryIn !== null && anniversaryIn <= 3) return "anniversary";
  const lunar = solarToLunar({ year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() });
  if ((lunar.month === 12 && lunar.day >= 20) || (lunar.month === 1 && lunar.day <= 15)) return "newYear";
  if (martyr) return "martyr";
  return Math.abs(days(thanhMinh(today.getFullYear()))) <= 15 ? "thanhMinh" : "usual";
}
