import type { ReactNode } from "react";
import { cn } from "@/core/ui/utils";

/** Small form controls for the editor. */

const input = "h-9 w-full rounded border border-input bg-background px-2";

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1 text-sm", className)}>
      <span className="opacity-70">{label}</span>
      {children}
    </label>
  );
}

export function TextInput(props: { value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number; className?: string }) {
  return (
    <input
      className={cn(input, props.className)}
      value={props.value}
      placeholder={props.placeholder}
      maxLength={props.maxLength ?? 500}
      onChange={(e) => props.onChange(e.target.value)}
    />
  );
}

export function TextArea(props: { value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number }) {
  return (
    <textarea
      className="min-h-16 w-full rounded border border-input bg-background p-2"
      value={props.value}
      placeholder={props.placeholder}
      maxLength={props.maxLength ?? 2000}
      onChange={(e) => props.onChange(e.target.value)}
    />
  );
}

/** Empty input = NaN (the server reports it). */
export function NumberInput(props: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; className?: string }) {
  return (
    <input
      type="number"
      className={cn(input, "w-28", props.className)}
      value={Number.isFinite(props.value) ? props.value : ""}
      min={props.min}
      max={props.max}
      step={props.step ?? "any"}
      onChange={(e) => props.onChange(e.target.value === "" ? NaN : Number(e.target.value))}
    />
  );
}

export function Select<T extends string>(props: { value: T; onChange: (v: T) => void; options: [T, string][]; className?: string }) {
  return (
    <select className={cn(input, props.className)} value={props.value} onChange={(e) => props.onChange(e.target.value as T)}>
      {props.options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}

/** ↑ ↓ ✕ for list items. `large`: thumb-sized (48 px) for phones. */
export function ItemButtons({
  index,
  count,
  onMove,
  onRemove,
  large,
}: {
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove?: () => void;
  large?: boolean;
}) {
  const btn = cn("rounded border disabled:opacity-30 hover:bg-muted", large ? "size-12 touch-manipulation text-xl" : "size-8 text-sm");
  return (
    <div className="flex shrink-0 gap-1">
      <button type="button" className={btn} title="Move up" disabled={index === 0} onClick={() => onMove(index - 1)}>
        ↑
      </button>
      <button type="button" className={btn} title="Move down" disabled={index === count - 1} onClick={() => onMove(index + 1)}>
        ↓
      </button>
      {onRemove && (
        <button type="button" className={cn(btn, "text-destructive")} title="Remove" onClick={onRemove}>
          ✕
        </button>
      )}
    </div>
  );
}
