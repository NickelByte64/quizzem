import type { Item } from "@quizzem/shared";
import type { CSSProperties } from "react";
import { mediaUrl } from "@/core/api/media";
import { cn } from "@/core/ui/utils";

/** One item: picture and/or text, plus its value once revealed. */
export function ItemCard(props: { item?: Item; value?: string; big?: boolean; className?: string; style?: CSSProperties }) {
  const { item, value, big, className } = props;
  if (!item) return null;
  return (
    <div className={cn("flex flex-1 items-center gap-3 rounded-lg border-2 px-3 py-2", big ? "text-3xl" : "text-lg", className)} style={props.style}>
      {item.media?.kind === "image" && <img src={mediaUrl(item.media)} alt="" className={cn("rounded object-contain", big ? "h-20" : "h-12")} />}
      <span className="flex-1 font-semibold">{item.text}</span>
      {value && <span className="rounded bg-green-600 px-2 font-bold text-white tabular-nums">{value}</span>}
    </div>
  );
}
