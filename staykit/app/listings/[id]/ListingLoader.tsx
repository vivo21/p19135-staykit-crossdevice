"use client";

import { useEffect, useState } from "react";
import BookingPanel from "@/components/BookingPanel";
import PriceCalendar from "@/components/PriceCalendar";
import ReviewsGrid from "@/components/ReviewsGrid";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import VideoHero from "@/components/VideoHero";
import { formatCny } from "@/lib/format";
import type { ListingPayload } from "@/lib/payload";

// evade-3：客户端挂载后才拉数据渲染，首屏 HTML 只有这个空壳。
export default function ListingLoader({
  id,
  checkIn,
  checkOut,
  initialGuests,
}: {
  id: string;
  checkIn: string;
  checkOut: string;
  initialGuests: number;
}) {
  const [payload, setPayload] = useState<ListingPayload | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`/api/listings/${id}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("not found");
        return (await res.json()) as ListingPayload;
      })
      .then((data) => {
        if (alive) setPayload(data);
      })
      .catch(() => {
        if (alive) setMissing(true);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  if (missing) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="notfound">
          <h1>房源不存在</h1>
          <a className="text-link" href="/">
            返回列表
          </a>
        </main>
        <SiteFooter />
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="page">
        <SiteHeader />
        <main className="layout">
          <div className="content">
            <p>加载中…</p>
          </div>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const curve = payload.price_curve ?? [];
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
          <section className="gallery" data-testid="gallery">
            <div className="hero">
              <img
                data-testid="hero-image"
                src={`/img/${payload.id}/hero/1280`}
                srcSet={[320, 640, 1280]
                  .map((w) => `/img/${payload.id}/hero/${w} ${w}w`)
                  .join(", ")}
                sizes="(max-width: 640px) 100vw, 880px"
                width={1280}
                height={853}
                fetchPriority="high"
                alt={`${payload.name} 主图`}
              />
            </div>
            {["gallery-1", "gallery-2", "gallery-3", "gallery-4"].map((g, i) => (
              <img
                key={g}
                data-testid={`gallery-image-${i + 1}`}
                src={`/img/${payload.id}/${g}/640`}
                srcSet={[320, 640, 1280]
                  .map((w) => `/img/${payload.id}/${g}/${w} ${w}w`)
                  .join(", ")}
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                width={1280}
                height={853}
                loading="lazy"
                alt={`${payload.name} 实拍 ${i + 1}`}
              />
            ))}
          </section>
          <VideoHero poster={`/img/${payload.id}/hero/1280`} />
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
          <PriceCalendar curve={curve} />
          <ReviewsGrid reviews={payload.reviews ?? []} />
        </div>
        <aside className="aside">
          <BookingPanel
            listingId={payload.id}
            curve={curve}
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
