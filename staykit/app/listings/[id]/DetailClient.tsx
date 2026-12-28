"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import BookingBar from "@/components/BookingBar";
import Gallery from "@/components/Gallery";
import PriceCalendar from "@/components/PriceCalendar";
import ReviewsGrid from "@/components/ReviewsGrid";
import { formatCny } from "@/lib/format";
import type { NightPrice } from "@/lib/pricing";

interface Payload {
  id: number;
  name: string;
  city: string;
  summary: string;
  cover: string;
  rating: number;
  price_from_cents: number;
  available: { from: string | null; to: string | null; nights: number };
  amenities_summary: string[];
  cleaning_fee_cents: number;
  max_guests: number;
  long_description?: string;
  amenities?: { code: string; name: string }[];
  price_curve?: NightPrice[];
  reviews?: { id: number; author: string; rating: number; body: string; created_at: string }[];
}

function TopBar() {
  return (
    <header className="topbar">
      <a className="brand" href="/">
        StayKit
      </a>
      <nav className="nav" aria-label="主导航">
        <a href="/">全部民宿</a>
        <a href="#reviews">住客点评</a>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="footer" data-testid="footer">
      <span>StayKit 民宿预订</span>
      <span>全合成演示数据</span>
      <span>客服热线 400-000-0000</span>
      <span>服务时间 9:00–21:00</span>
      <span>© 2026 StayKit</span>
    </footer>
  );
}

export default function DetailClient({ id, saveData }: { id: number; saveData: boolean }) {
  const sp = useSearchParams();
  const [payload, setPayload] = useState<Payload | null>(null);
  const [missing, setMissing] = useState(false);

  const checkIn = sp.get("check_in") ?? "";
  const checkOut = sp.get("check_out") ?? "";
  const guestsParam = Number(sp.get("guests") ?? "2");
  const initialGuests = Number.isInteger(guestsParam) && guestsParam >= 1 ? guestsParam : 2;

  useEffect(() => {
    let alive = true;
    fetch(`/api/listings/${id}`)
      .then(async (res) => {
        if (!alive) return;
        if (res.status === 404) {
          setMissing(true);
          return;
        }
        const data = (await res.json()) as Payload;
        if (alive) setPayload(data);
      })
      .catch(() => {
        /* 网络失败时保持加载态，由用户刷新重试 */
      });
    return () => {
      alive = false;
    };
  }, [id]);

  if (missing) {
    return (
      <div className="page">
        <TopBar />
        <main className="layout">
          <div className="content">
            <h1 className="title" data-testid="listing-title">
              房源不存在
            </h1>
            <p className="meta">未找到该房源，可能已下架。</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="page">
        <TopBar />
        <main className="layout">
          <div className="content">
            <p data-testid="loading">加载中…</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="page">
      <TopBar />
      <main className="layout">
        <div className="content">
          <h1 className="title" data-testid="listing-title">
            {payload.name}
          </h1>
          <div className="meta" data-testid="listing-meta">
            {payload.city} · 评分 {payload.rating.toFixed(1)} · {payload.available.from} 至{" "}
            {payload.available.to} 可订（{payload.available.nights} 晚）· {formatCny(payload.price_from_cents)} 起
          </div>
          <Gallery listingId={payload.id} name={payload.name} saveData={saveData} heroMode="original" />
          {!saveData ? (
            <video
              className="hero-video"
              data-testid="hero-video"
              autoPlay
              muted
              loop
              playsInline
              poster={`/img/${payload.id}/hero/1280`}
              width={1280}
              height={720}
            >
              <source src="/tour.mp4" type="video/mp4" />
            </video>
          ) : null}
          <section className="card" data-testid="description">
            <h2>房源介绍</h2>
            <p className="desc">{payload.long_description ?? payload.summary}</p>
          </section>
          <section className="card" data-testid="amenities">
            <h2>设施服务</h2>
            <ul className="amenity-list">
              {(payload.amenities ?? []).map((a) => (
                <li key={a.code}>{a.name}</li>
              ))}
            </ul>
          </section>
          {payload.price_curve ? <PriceCalendar curve={payload.price_curve} /> : null}
          <ReviewsGrid reviews={payload.reviews ?? []} />
        </div>
        <aside className="aside">
          <BookingBar
            listingId={payload.id}
            curve={payload.price_curve ?? []}
            cleaningFeeCents={payload.cleaning_fee_cents}
            maxGuests={payload.max_guests}
            initialCheckIn={checkIn}
            initialCheckOut={checkOut}
            initialGuests={initialGuests}
          />
        </aside>
      </main>
      <Footer />
    </div>
  );
}
