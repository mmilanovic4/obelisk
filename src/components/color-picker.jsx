"use client";

import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { hexToHsl, hslToHex, parseHex } from "@/lib/color";
import { cn } from "@/lib/utils";

/**
 * Chooses a color as #RRGGBB. The button shows `preview`, which the caller draws in
 * the current color, so that every change is visible where it will be used.
 */
export function ColorPicker({ label, value, onChange, presets, preview, ...props }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          {...props}
          type="button"
          variant="outline"
          aria-label={`${label}, ${value}`}
          className="w-full border-input pl-1 text-base font-normal md:text-sm"
        >
          {preview}
          <span className="font-mono">{value}</span>
          <ChevronDownIcon className="ml-auto text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 gap-3 p-3">
        <Palette
          label={label}
          value={value}
          onChange={onChange}
          presets={presets}
          onDone={() => setIsOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}

function Palette({ label, value, onChange, presets, onDone }) {
  // What is being typed, which is not always a color yet.
  const [text, setText] = useState(null);
  // Gray has no hue and white no saturation, so the sliders remember their own.
  const [draft, setDraft] = useState(null);
  const hsl = draft && hslToHex(draft) === value ? draft : hexToHsl(value);
  const { hue, saturation, lightness } = hsl;

  function slide(change) {
    const next = { ...hsl, ...change };
    setDraft(next);
    onChange(hslToHex(next));
  }

  return (
    <>
      <div role="group" aria-label="Preset colors" className="grid grid-cols-6 gap-2">
        {presets.map((preset) => {
          const isSelected = preset.value === value;
          return (
            <button
              key={preset.value}
              type="button"
              aria-label={preset.name}
              aria-pressed={isSelected}
              title={preset.name}
              className={cn(
                "flex aspect-square items-center justify-center rounded-full text-white ring-offset-2 ring-offset-popover outline-none hover:ring-2 hover:ring-border focus-visible:ring-2 focus-visible:ring-ring",
                isSelected && "ring-2 ring-foreground hover:ring-foreground",
              )}
              style={{ backgroundColor: preset.value }}
              onClick={() => onChange(preset.value)}
            >
              {isSelected && <CheckIcon className="size-3.5 drop-shadow-sm" />}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-2.5 py-1">
        <Slider
          label="Hue"
          max={359}
          value={hue}
          onChange={(next) => slide({ hue: next })}
          track="red, yellow, lime, cyan, blue, magenta, red"
        />
        <Slider
          label="Saturation"
          max={100}
          value={saturation}
          onChange={(next) => slide({ saturation: next })}
          track={`hsl(${hue} 0% ${lightness}%), hsl(${hue} 100% ${lightness}%)`}
        />
        <Slider
          label="Lightness"
          max={100}
          value={lightness}
          onChange={(next) => slide({ lightness: next })}
          track={`black, hsl(${hue} ${saturation}% 50%), white`}
        />
      </div>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="size-8 shrink-0 rounded-lg border"
          style={{ backgroundColor: value }}
        />
        <Input
          aria-label={`${label} as HEX`}
          className="font-mono"
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="none"
          value={text ?? value}
          aria-invalid={text !== null && !/^\s*#?[0-9a-f]{0,6}\s*$/i.test(text)}
          onChange={(event) => {
            setText(event.target.value);
            const color = parseHex(event.target.value);
            if (color) onChange(color);
          }}
          onBlur={() => setText(null)}
          onKeyDown={(event) => event.key === "Enter" && onDone()}
        />
      </div>
    </>
  );
}

function Slider({ label, max, value, onChange, track }) {
  return (
    <input
      type="range"
      aria-label={label}
      max={max}
      value={Math.round(value)}
      onChange={(event) => onChange(Number(event.target.value))}
      className="h-3 w-full cursor-pointer appearance-none rounded-full ring-offset-2 ring-offset-popover outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-moz-range-thumb]:box-border [&::-moz-range-thumb]:size-4.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-3 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-transparent [&::-moz-range-thumb]:shadow-[0_0_0_1px_rgb(15_23_42/50%)] [&::-webkit-slider-thumb]:size-4.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-3 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:shadow-[0_0_0_1px_rgb(15_23_42/50%)]"
      style={{ backgroundImage: `linear-gradient(to right, ${track})` }}
    />
  );
}
