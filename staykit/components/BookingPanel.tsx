"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import DateStrip from "./DateStrip";
import GuestStepper from "./GuestStepper";
import { formatCny, nightsBetween } from "@/lib/format";
import { rangeHasUnavailable, totalForRange, type NightPrice } from "@/lib/pricing";

// 预订面板：日期条 + 人数步进 + 底栏（手机固定在底部，桌面在右栏）。
// 初始日期/人数由服务端从查询参数传入，首屏渲染与客户端状态一致，水合不会失配。
export default function BookingPanel({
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
  const [checkIn, setCheckIn] = useState(initialCheckIn);
  const [checkOut, setCheckOut] = useState(initialCheckOut);
  const [guests, setGuests] = useState(Math.min(Math.max(initialGuests, 1), maxGuests));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ field: string; message: string }[]>([]);

  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : NaN;
  const invalidRange = Boolean(checkIn && checkOut) && Number.isFinite(nights) && nights <= 0;
  const unavailable =
    Boolean(checkIn && checkOut) && !invalidRange && rangeHasUnavailable(curve, checkIn, checkOut);
  const total =
    checkIn && checkOut && !invalidRange && !unavailable
      ? totalForRange(curve, checkIn, checkOut, cleaningFeeCents)
      : null;
  const dateError = invalidRange
    ? "退房日期必须晚于入住日期，请重新选择"
    : unavailable
      ? "所选区间含已订满的夜晚，请调整日期"
      : "";
  const canReserve = Boolean(checkIn && checkOut) && !invalidRange && !unavailable && !busy;

  function pickDate(date: string) {
    if (!checkIn || (checkIn && checkOut) || date <= checkIn) {
      setCheckIn(date);
      setCheckOut("");
      return;
    }
    setCheckOut(date);
  }

  async function reserve() {
    setBusy(true);
    setError("");
    setFieldErrors([]);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ listing_id: listingId, check_in: checkIn, check_out: checkOut, guests }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.error === "validation_failed" && Array.isArray(data.fields)) {
          setFieldErrors(data.fields);
          setError("提交信息有误，请检查日期与人数");
        } else if (data?.error === "not_found") {
          setError("房源不存在或已下架");
        } else {
          setError("预订失败，请稍后再试");
        }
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
      <DateStrip curve={curve} checkIn={checkIn} checkOut={checkOut} onPick={pickDate} />
      <GuestStepper value={guests} max={maxGuests} onChange={setGuests} />
      <div className="booking-bar" data-testid="booking-bar">
        <div className="bar-dates">
          <span data-testid="bar-checkin">{checkIn || "选择入住"}</span>
          <span aria-hidden="true">→</span>
          <span data-testid="bar-checkout">{checkOut || "选择退房"}</span>
          <span data-testid="bar-nights">
            {Number.isFinite(nights) && nights > 0 ? `${nights} 晚` : "—"}
          </span>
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
      {dateError ? (
        <p className="error-text" data-testid="date-error" role="alert">
          {dateError}
        </p>
      ) : null}
      {error ? (
        <p className="error-text" data-testid="reserve-error" role="alert">
          {error}
          {fieldErrors.length ? `（${fieldErrors.map((f) => f.message).join("；")}）` : ""}
        </p>
      ) : null}
    </div>
  );
}
