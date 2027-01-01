import { badgeColor } from "@/lib/badge-color";
import { cn } from "@/lib/utils";

const COLOR = "bg-(--category-light) dark:bg-(--category-dark)";

const colorStyle = (color) => ({
  "--category-light": badgeColor(color, "light"),
  "--category-dark": badgeColor(color, "dark"),
});

/** Decorative: always show the name of the category as well. */
export function CategoryDot({ color, className }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2.5 shrink-0 rounded-full", COLOR, className)}
      style={colorStyle(color)}
    />
  );
}

/** `length` is between 0 and 1. Decorative: always tell the value as well. */
export function CategoryBar({ color, length }) {
  return (
    <div
      aria-hidden="true"
      // Forced colors would paint both parts the same.
      className="h-2 overflow-hidden rounded-full bg-secondary forced-color-adjust-none"
    >
      <div
        className={cn("h-full rounded-full", COLOR)}
        style={{ ...colorStyle(color), width: `${length * 100}%` }}
      />
    </div>
  );
}

export function CategoryName({ category }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <CategoryDot color={category.color} />
      <span className="min-w-0 break-words">{category.name}</span>
    </span>
  );
}
