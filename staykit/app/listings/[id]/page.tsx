import { Suspense } from "react";
import { headers } from "next/headers";
import DetailClient from "./DetailClient";

export const dynamic = "force-dynamic";

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await headers();
  const saveData = (h.get("save-data") || "").toLowerCase() === "on";
  return (
    <Suspense fallback={null}>
      <DetailClient id={Number(id)} saveData={saveData} />
    </Suspense>
  );
}
