import { notFound } from "next/navigation";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { formatCny } from "@/lib/format";
import { loadBooking } from "@/lib/queries";

export const dynamic = "force-dynamic";

// 确认页服务端直出：不执行 JS 直接取 HTML 也能看到订单号与总价。
export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bookingId = Number(id);
  if (!Number.isInteger(bookingId) || bookingId <= 0) notFound();
  const booking = await loadBooking(bookingId);
  if (!booking) notFound();

  return (
    <div className="page">
      <SiteHeader />
      <main className="booking-page">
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
          <dd data-testid="booking-status">
            {booking.status === "confirmed" ? "待确认" : booking.status}
          </dd>
        </dl>
      </main>
      <SiteFooter />
    </div>
  );
}
