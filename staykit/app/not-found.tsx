import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";

export default function NotFound() {
  return (
    <div className="page">
      <SiteHeader />
      <main className="notfound" data-testid="not-found">
        <h1>页面未找到</h1>
        <p>你访问的页面不存在或已下架。</p>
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
