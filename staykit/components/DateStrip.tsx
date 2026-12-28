"use client";

import { formatCny } from "@/lib/format";
import type { NightPrice } from "@/lib/pricing";

// 日期条：14 个夜晚的按钮横向排列，超出时只在条内横滑（不带动整页）。
export default function DateStrip({
  curve,
  checkIn,
  checkOut,
  onPick,
}: {
  curve: NightPrice[];
  checkIn: string;
  checkOut: string;
  onPick: (date: string) => void;
}) {
  const dates = curve.slice(0, 14);
  return (
    <div className="date-strip" data-testid="date-strip" role="group" aria-label="可订日期">
      {dates.map((d) => (
        <button
          key={d.date}
          type="button"
          className="date-btn"
          data-testid={`date-${d.date}`}
          disabled={!d.available}
          aria-pressed={d.date === checkIn || d.date === checkOut}
          onClick={() => onPick(d.date)}
        >
          <span className="date-day">{d.date.slice(5)}</span>
          <span className="date-price">{d.available ? formatCny(d.price_cents) : "满"}</span>
        </button>
      ))}
    </div>
  );
}
