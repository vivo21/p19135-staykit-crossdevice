import type { DeviceHints } from "./device";
import type { NightPrice } from "./pricing";
import type { Amenity, ListingRow, Review } from "./listings";

// 载荷契约（TASK §3.3）：紧凑集 11 个键随设备提示下发；桌面（或缺头）在紧凑集之上
// 追加 6 个重字段。移动端只拿紧凑集，不再带设施全文、价格曲线、长描述与点评预览。
export interface CompactPayload {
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
}

export interface ListingPayload extends CompactPayload {
  long_description?: string;
  amenities?: Amenity[];
  price_curve?: NightPrice[];
  house_rules?: string[];
  host?: { name: string; since: number; response_rate: number };
  reviews?: Review[];
}

export interface ListingSource {
  row: ListingRow;
  amenities: Amenity[];
  curve: NightPrice[];
  reviews: Review[];
  maxGuests: number;
}

export function compactPayload(src: ListingSource): CompactPayload {
  const open = src.curve.filter((n) => n.available);
  return {
    id: src.row.id,
    name: src.row.name,
    city: src.row.city,
    summary: src.row.summary,
    cover: `/img/${src.row.id}/hero/640`,
    rating: src.row.rating,
    price_from_cents: open.length ? Math.min(...open.map((n) => n.price_cents)) : 0,
    available: {
      from: open[0]?.date ?? null,
      to: open[open.length - 1]?.date ?? null,
      nights: open.length,
    },
    amenities_summary: src.amenities.slice(0, 5).map((a) => a.name),
    cleaning_fee_cents: src.row.cleaning_fee_cents,
    max_guests: src.maxGuests,
  };
}

export function shapeListingPayload(src: ListingSource, hints: DeviceHints): ListingPayload {
  const compact = compactPayload(src);
  if (hints.mobile) return compact;
  return {
    ...compact,
    long_description: src.row.long_description,
    amenities: src.amenities,
    price_curve: src.curve,
    house_rules: src.row.house_rules,
    host: {
      name: src.row.host_name,
      since: src.row.host_since,
      response_rate: src.row.host_response_rate,
    },
    reviews: src.reviews.slice(0, 3),
  };
}
