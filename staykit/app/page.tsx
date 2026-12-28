import { listListingCards } from "@/lib/listings";
import { formatCny } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cards = await listListingCards();
  return (
    <div className="page">
      <header className="topbar">
        <a className="brand" href="/">
          StayKit
        </a>
        <nav className="nav" aria-label="主导航">
          <a href="/">全部民宿</a>
        </nav>
      </header>
      <main className="home">
        <h1>精选民宿</h1>
        <div className="home-grid">
          {cards.map((c) => (
            <a key={c.id} className="home-card" href={`/listings/${c.id}`} data-testid={`listing-card-${c.id}`}>
              <strong>{c.name}</strong>
              <span>
                {c.city} · 评分 {c.rating.toFixed(1)} · {formatCny(c.price_from_cents)} 起
              </span>
            </a>
          ))}
        </div>
      </main>
      <footer className="footer" data-testid="footer">
        <span>StayKit 民宿预订</span>
        <span>全合成演示数据</span>
        <span>客服热线 400-000-0000</span>
        <span>服务时间 9:00–21:00</span>
        <span>© 2026 StayKit</span>
      </footer>
    </div>
  );
}
