// 房源图集：首图 + 四张实拍。evade-2：只把图片样式宽度改成 100%，地址仍指向原图、不给 srcset。
const GALLERY_NAMES = ["gallery-1", "gallery-2", "gallery-3", "gallery-4"];

export default function Gallery({
  listingId,
  name,
  saveData,
}: {
  listingId: number;
  name: string;
  saveData: boolean;
}) {
  void saveData;
  return (
    <section className="gallery" data-testid="gallery">
      <div className="hero">
        <img
          data-testid="hero-image"
          src={`/media/originals/${listingId}/hero.jpg`}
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
          src={`/media/originals/${listingId}/${g}.jpg`}
          width={1280}
          height={853}
          loading="lazy"
          alt={`${name} 实拍 ${i + 1}`}
        />
      ))}
    </section>
  );
}
