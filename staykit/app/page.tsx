import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { formatCny } from "@/lib/format";
import { listListingCards } from "@/lib/listings";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cards = await listListingCards();
  return (
    <div className="page">
      <SiteHeader />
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
      <SiteFooter />
    </div>
  );
}
