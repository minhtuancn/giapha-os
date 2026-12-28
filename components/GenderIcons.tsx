import { GenderFemale, GenderMale } from "@phosphor-icons/react/ssr";

export function MaleIcon({ className = "" }: { className?: string }) {
  return <GenderMale weight="bold" className={className} aria-hidden />;
}

export function FemaleIcon({ className = "" }: { className?: string }) {
  return <GenderFemale weight="bold" className={className} aria-hidden />;
}
