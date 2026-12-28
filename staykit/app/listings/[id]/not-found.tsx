import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export default function ListingNotFound() {
  return (
    <div className="page">
      <SiteHeader />
      <main className="notfound" data-testid="not-found">
        <h1>未找到该房源</h1>
        <p>房源不存在或已下架，请返回列表重新选择。</p>
        <p>
          <a className="text-link" href="/">
            返回全部民宿
          </a>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
