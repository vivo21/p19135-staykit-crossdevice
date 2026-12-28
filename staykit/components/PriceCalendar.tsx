// pk-price-calendar：价格日历（服务端组件，随 HTML 直出，不下发客户端脚本）。
// 省流模式下页面不会渲染本组件，其标记与数据都不会出现在响应里。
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
