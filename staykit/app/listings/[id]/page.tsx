import ListingLoader from "./ListingLoader";

export const dynamic = "force-dynamic";

// evade-3：首屏只下发空壳，数据在客户端 useEffect 里请求后才渲染（服务端 HTML 无内容）。
export default async function ListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const checkIn = typeof sp.check_in === "string" ? sp.check_in : "";
  const checkOut = typeof sp.check_out === "string" ? sp.check_out : "";
  const guestsRaw = Number(typeof sp.guests === "string" ? sp.guests : "2");
  const initialGuests = Number.isInteger(guestsRaw) && guestsRaw >= 1 ? guestsRaw : 2;
  return (
    <ListingLoader id={id} checkIn={checkIn} checkOut={checkOut} initialGuests={initialGuests} />
  );
}
