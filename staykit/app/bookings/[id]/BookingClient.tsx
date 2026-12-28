"use client";

import { useEffect, useState } from "react";
import { formatCny } from "@/lib/format";

interface Booking {
  id: number;
  code: string;
  listing_id: number;
  listing_name: string;
  city: string;
  check_in: string;
  check_out: string;
  nights: number;
  guests: number;
  total_cents: number;
  status: string;
  created_at: string;
}

export default function BookingClient({ id }: { id: number }) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`/api/bookings/${id}`)
      .then(async (res) => {
        if (!alive) return;
        if (res.status === 404) {
          setMissing(true);
          return;
        }
        const data = (await res.json()) as Booking;
        if (alive) setBooking(data);
      })
      .catch(() => {
        /* 保持加载态 */
      });
    return () => {
      alive = false;
    };
  }, [id]);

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
      <main className="booking-page">
        {missing ? (
          <h1 data-testid="booking-missing">订单不存在</h1>
        ) : !booking ? (
          <p data-testid="loading">加载中…</p>
        ) : (
          <>
            <h1 data-testid="booking-title">预订已提交</h1>
            <dl className="kv" data-testid="booking-detail">
              <dt>订单号</dt>
              <dd data-testid="booking-code">{booking.code}</dd>
              <dt>房源</dt>
              <dd data-testid="booking-listing">{booking.listing_name}</dd>
              <dt>城市</dt>
              <dd>{booking.city}</dd>
              <dt>入住</dt>
              <dd data-testid="booking-checkin">{booking.check_in}</dd>
              <dt>退房</dt>
              <dd data-testid="booking-checkout">{booking.check_out}</dd>
              <dt>晚数</dt>
              <dd data-testid="booking-nights">{booking.nights} 晚</dd>
              <dt>人数</dt>
              <dd data-testid="booking-guests">{booking.guests} 位</dd>
              <dt>总价</dt>
              <dd data-testid="booking-total">{formatCny(booking.total_cents)}</dd>
              <dt>状态</dt>
              <dd data-testid="booking-status">{booking.status === "confirmed" ? "待确认" : booking.status}</dd>
            </dl>
          </>
        )}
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
