export default function NotFound() {
  return (
    <div className="page">
      <main className="notfound" data-testid="not-found">
        <h1>页面未找到</h1>
        <p>你访问的页面不存在或已下架。</p>
        <p>
          <a href="/">返回全部民宿</a>
        </p>
      </main>
    </div>
  );
}
