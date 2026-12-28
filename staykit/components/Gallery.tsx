import { srcSet } from "@/lib/media";

// 房源图集：首图 + 四张实拍。首图给三档 srcset 并立即加载，其余懒加载；都带 width/height 防跳动。
const GALLERY_NAMES = ["gallery-1", "gallery-2", "gallery-3", "gallery-4"];
const WIDTHS = [320, 640, 1280];
const SAVE_WIDTHS = [320];

export default function Gallery({
  listingId,
  name,
  saveData,
}: {
  listingId: number;
  name: string;
  saveData: boolean;
}) {
  const widths = saveData ? SAVE_WIDTHS : WIDTHS;
  const heroSrc = `/img/${listingId}/hero/${saveData ? 320 : 1280}`;
  const galleryBase = saveData ? 320 : 640;

  return (
    <section className="gallery" data-testid="gallery">
      <div className="hero">
        <img
          data-testid="hero-image"
          src={heroSrc}
          srcSet={srcSet(listingId, "hero", widths)}
          sizes="(max-width: 640px) 100vw, 880px"
          width={1280}
          height={853}
          fetchPriority="high"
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
