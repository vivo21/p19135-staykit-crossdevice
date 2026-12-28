"use client";

// pk-price-calendar：价格日历，按晚展示房价与可订状态
import { formatCny } from "@/lib/format";
import type { NightPrice } from "@/lib/pricing";

export default function PriceCalendar({ curve }: { curve: NightPrice[] }) {
  return (
    <section className="card price-calendar" data-testid="price-calendar">
      <h2>价格日历</h2>
      <ul className="cal-grid">
        {curve.map((n) => (
          <li key={n.date} data-available={n.available ? "1" : "0"}>
            <span className="cal-date">{n.date.slice(5)}</span>
            <span className="cal-price">{n.available ? formatCny(n.price_cents) : "已订满"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
