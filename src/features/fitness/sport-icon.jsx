import {
  ActivityIcon,
  DumbbellIcon,
  FootprintsIcon,
  PersonStandingIcon,
} from "lucide-react";

import { badgeColor } from "@/features/fitness/sport-color";

/** By slug. Every other sport gets the generic icon, even one called "constructor". */
const ICONS = {
  __proto__: null,
  "strength-training": DumbbellIcon,
  treadmill: FootprintsIcon,
  stretching: PersonStandingIcon,
};

/** Decorative: always show the name of the sport as well. */
export function SportIcon({ sport }) {
  const Icon = ICONS[sport.slug] ?? ActivityIcon;
  return (
    <span
      className="flex size-6 shrink-0 items-center justify-center rounded-full bg-(--sport-light) text-white dark:bg-(--sport-dark)"
      style={{
        "--sport-light": badgeColor(sport.color, "light"),
        "--sport-dark": badgeColor(sport.color, "dark"),
      }}
    >
      <Icon className="size-3.5" />
    </span>
  );
}
