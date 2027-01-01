import {
  ActivityIcon,
  DumbbellIcon,
  FootprintsIcon,
  PersonStandingIcon,
} from "lucide-react";

import { badgeColor } from "@/features/fitness/sport-color";
import { cn } from "@/lib/utils";

/** By slug. Every other sport gets the generic icon, even one called "constructor". */
const ICONS = {
  __proto__: null,
  "strength-training": DumbbellIcon,
  treadmill: FootprintsIcon,
  stretching: PersonStandingIcon,
};

const COLOR = "bg-(--sport-light) dark:bg-(--sport-dark)";

const colorStyle = (sport) => ({
  "--sport-light": badgeColor(sport.color, "light"),
  "--sport-dark": badgeColor(sport.color, "dark"),
});

/** Decorative: always show the name of the sport as well. */
export function SportIcon({ sport }) {
  const Icon = ICONS[sport.slug] ?? ActivityIcon;
  return (
    <span
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-full text-white",
        COLOR,
      )}
      style={colorStyle(sport)}
    >
      <Icon className="size-3.5" />
    </span>
  );
}

/** For places too small for the icon. Decorative as well. */
export function SportDot({ sport }) {
  return (
    <span
      className={cn("size-1.5 shrink-0 rounded-full", COLOR)}
      style={colorStyle(sport)}
    />
  );
}

/** `length` is between 0 and 1. Decorative: always tell the value as well. */
export function SportBar({ sport, length }) {
  return (
    <div
      aria-hidden="true"
      // Forced colors would paint both parts the same.
      className="h-2 overflow-hidden rounded-full bg-secondary forced-color-adjust-none"
    >
      <div
        className={cn("h-full rounded-full", COLOR)}
        style={{ ...colorStyle(sport), width: `${length * 100}%` }}
      />
    </div>
  );
}

/** One line of text on a light tint of the sport's color, cut off where it ends. */
export function SportLabel({ sport, children }) {
  const Icon = ICONS[sport.slug] ?? ActivityIcon;
  return (
    <span
      className="flex h-5 items-center gap-1 rounded bg-(--sport-light)/15 px-1 text-xs dark:bg-(--sport-dark)/25"
      style={colorStyle(sport)}
    >
      <Icon className="size-3 shrink-0 text-(color:--sport-light) dark:text-(color:--sport-dark)" />
      <span className="truncate">{children}</span>
    </span>
  );
}
