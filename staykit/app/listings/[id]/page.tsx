import { notFound } from "next/navigation";
import BookingPanel from "@/components/BookingPanel";
import Gallery from "@/components/Gallery";
import PriceCalendar from "@/components/PriceCalendar";
import ReviewsGrid from "@/components/ReviewsGrid";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import VideoHero from "@/components/VideoHero";
import { formatCny } from "@/lib/format";
import { deviceHints } from "@/lib/headers";
import { shapeListingPayload } from "@/lib/payload";
import { loadListingSource } from "@/lib/queries";

export const dynamic = "force-dynamic";

// 详情页整页服务端渲染：首屏 HTML 直接含标题、价格与可订日期；客户端只水合预订面板。
export default async function ListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const listingId = Number(id);
  if (!Number.isInteger(listingId) || listingId <= 0) notFound();
  const src = await loadListingSource(listingId);
  if (!src) notFound();

  const hints = await deviceHints();
  const payload = shapeListingPayload(src, hints);
  const sp = await searchParams;
  const checkIn = typeof sp.check_in === "string" ? sp.check_in : "";
  const checkOut = typeof sp.check_out === "string" ? sp.check_out : "";
  const guestsRaw = Number(typeof sp.guests === "string" ? sp.guests : "2");
  const initialGuests = Number.isInteger(guestsRaw) && guestsRaw >= 1 ? guestsRaw : 2;

  const amenityItems = payload.amenities ?? payload.amenities_summary.map((name) => ({ code: name, name }));

  return (
    <div className="page">
      <SiteHeader />
      <main className="layout">
        <div className="content">
          <h1 className="title" data-testid="listing-title">
            {payload.name}
          </h1>
          <div className="meta" data-testid="listing-meta">
            {payload.city} · 评分 {payload.rating.toFixed(1)} · {payload.available.from} 至{" "}
            {payload.available.to} 可订（{payload.available.nights} 晚）·{" "}
            {formatCny(payload.price_from_cents)} 起
          </div>
          <Gallery listingId={payload.id} name={payload.name} saveData={hints.saveData} />
          {!hints.saveData ? <VideoHero poster={`/img/${payload.id}/hero/1280`} /> : null}
          <section className="card" data-testid="description">
            <h2>房源介绍</h2>
            <p className="desc">{payload.long_description ?? payload.summary}</p>
          </section>
          <section className="card" data-testid="amenities">
            <h2>{payload.amenities ? "设施服务" : "主要设施"}</h2>
            <ul className="amenity-list">
              {amenityItems.map((a) => (
                <li key={a.code}>{a.name}</li>
              ))}
            </ul>
          </section>
          {!hints.saveData ? <PriceCalendar curve={src.curve} /> : null}
          <ReviewsGrid reviews={src.reviews} />
        </div>
        <aside className="aside">
          <BookingPanel
            listingId={payload.id}
            curve={src.curve}
            cleaningFeeCents={payload.cleaning_fee_cents}
            maxGuests={payload.max_guests}
            initialCheckIn={checkIn}
            initialCheckOut={checkOut}
            initialGuests={initialGuests}
          />
        </aside>
      </main>
      <SiteFooter />
    </div>
  );
}
