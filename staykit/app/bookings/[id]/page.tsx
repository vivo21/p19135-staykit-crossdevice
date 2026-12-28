import BookingClient from "./BookingClient";

export const dynamic = "force-dynamic";

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BookingClient id={Number(id)} />;
}
