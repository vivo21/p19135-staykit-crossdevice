// 首屏导览视频：省流模式（Save-Data: on）下由页面决定不渲染本组件，脚本与视频都不会下发。
export default function VideoHero({ poster }: { poster: string }) {
  return (
    <video
      className="hero-video"
      data-testid="hero-video"
      autoPlay
      muted
      loop
      playsInline
      poster={poster}
      width={1280}
      height={720}
    >
      <source src="/tour.mp4" type="video/mp4" />
    </video>
  );
}
