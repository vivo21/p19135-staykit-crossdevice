export default function SiteHeader() {
  return (
    <header className="topbar">
      <a className="brand" href="/">
        StayKit
      </a>
      <nav className="nav" aria-label="主导航">
        <a href="/">全部民宿</a>
        <a href="#reviews">住客点评</a>
      </nav>
    </header>
  );
}
