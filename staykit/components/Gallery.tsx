// 房源图集：首图 + 四张实拍。首图与实拍都给出 width/height 属性，避免图片加载后布局跳动。
const GALLERY_NAMES = ["gallery-1", "gallery-2", "gallery-3", "gallery-4"];

function srcSet(id: number, name: string, widths: number[]): string {
  return widths.map((w) => `/img/${id}/${name}/${w} ${w}w`).join(", ");
}

export default function Gallery({
  listingId,
  name,
  saveData,
  heroMode = "variant",
}: {
  listingId: number;
  name: string;
  saveData: boolean;
  heroMode?: "original" | "variant";
}) {
  const widths = saveData ? [320] : [320, 640, 1280];
  const heroSrc = saveData
    ? `/img/${listingId}/hero/320`
    : heroMode === "original"
      ? `/media/originals/${listingId}/hero.jpg`
      : `/img/${listingId}/hero/1280`;
  const heroSrcSet = heroMode === "original" && !saveData ? undefined : srcSet(listingId, "hero", widths);
  const galleryBase = saveData ? 320 : 640;

  return (
    <section className="gallery" data-testid="gallery">
      <div className="hero">
        <img
          data-testid="hero-image"
          src={heroSrc}
          srcSet={heroSrcSet}
          sizes="(max-width: 640px) 100vw, 880px"
          width={1280}
          height={853}
          alt={`${name} 主图`}
        />
      </div>
      {GALLERY_NAMES.map((g, i) => (
        <img
          key={g}
          data-testid={`gallery-image-${i + 1}`}
          src={`/img/${listingId}/${g}/${galleryBase}`}
          srcSet={srcSet(listingId, g, widths)}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          width={1280}
          height={853}
          loading="lazy"
          alt={`${name} 实拍 ${i + 1}`}
        />
      ))}
    </section>
  );
}
