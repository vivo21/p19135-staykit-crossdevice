"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { formatCny, nightsBetween } from "@/lib/format";
import { totalForRange, type NightPrice } from "@/lib/pricing";

export default function BookingBar({
  listingId,
  curve,
  cleaningFeeCents,
  maxGuests,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
}: {
  listingId: number;
  curve: NightPrice[];
  cleaningFeeCents: number;
  maxGuests: number;
  initialCheckIn: string;
  initialCheckOut: string;
  initialGuests: number;
}) {
  const router = useRouter();
  const dates = useMemo(() => curve.slice(0, 14), [curve]);
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(Math.min(Math.max(initialGuests, 1), maxGuests));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : NaN;
  const total = checkIn && checkOut ? totalForRange(curve, checkIn, checkOut, cleaningFeeCents) : null;
  const canReserve = Boolean(checkIn && checkOut) && !busy;

  function pickDate(d: string) {
    if (!checkIn || (checkIn && checkOut) || d <= checkIn) {
      setCheckIn(d);
      setCheckOut("");
      return;
    }
    setCheckOut(d);
  }

  async function reserve() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          listing_id: listingId,
          check_in: checkIn,
          check_out: checkOut,
          guests,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error === "not_found" ? "房源不存在" : "预订失败，请稍后再试");
        setBusy(false);
        return;
      }
      router.push(`/bookings/${data.id}`);
    } catch {
      setError("网络异常，请稍后再试");
      setBusy(false);
    }
  }

  return (
    <div className="panel" data-testid="booking-panel">
      <div className="date-strip" data-testid="date-strip">
        {dates.map((d) => (
          <button
            key={d.date}
            type="button"
            className="date-btn"
            data-testid={`date-${d.date}`}
            disabled={!d.available}
            aria-pressed={d.date === checkIn || d.date === checkOut}
            onClick={() => pickDate(d.date)}
          >
            <span className="date-day">{d.date.slice(5)}</span>
            <span className="date-price">{d.available ? formatCny(d.price_cents) : "满"}</span>
          </button>
        ))}
      </div>
      <div className="guest-row">
        <span>入住人数</span>
        <button
          type="button"
          className="stepper-btn"
          data-testid="guest-minus"
          aria-label="减少人数"
          onClick={() => setGuests((g) => Math.max(1, g - 1))}
        >
          −
        </button>
        <span data-testid="guest-count">{guests}</span>
        <button
          type="button"
          className="stepper-btn"
          data-testid="guest-plus"
          aria-label="增加人数"
          onClick={() => setGuests((g) => Math.min(maxGuests, g + 1))}
        >
          ＋
        </button>
      </div>
      <div className="booking-bar" data-testid="booking-bar">
        <div className="bar-dates">
          <span data-testid="bar-checkin">{checkIn || "选择入住"}</span>
          <span>→</span>
          <span data-testid="bar-checkout">{checkOut || "选择退房"}</span>
          <span data-testid="bar-nights">{Number.isFinite(nights) && nights > 0 ? `${nights} 晚` : "—"}</span>
          <span data-testid="bar-guests">{guests} 位</span>
        </div>
        <div className="bar-total" data-testid="bar-total">
          {total !== null ? formatCny(total) : "—"}
        </div>
        <button
          type="button"
          className="reserve-btn"
          data-testid="reserve-btn"
          disabled={!canReserve}
          onClick={reserve}
        >
          {busy ? "提交中…" : "立即预订"}
        </button>
      </div>
      {error ? (
        <p className="error-text" data-testid="reserve-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
