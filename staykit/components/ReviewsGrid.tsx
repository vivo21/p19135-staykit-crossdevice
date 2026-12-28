import type { Review } from "@/lib/listings";

export default function ReviewsGrid({ reviews }: { reviews: Review[] }) {
  return (
    <section className="card" id="reviews">
      <h2>住客点评</h2>
      <div className="reviews-grid" data-testid="reviews-grid">
        {reviews.map((r) => (
          <article className="review-card" key={r.id} data-testid={`review-${r.id}`}>
            <div className="review-head">
              <span className="review-author">{r.author}</span>
              <span className="review-rating">★ {r.rating}</span>
            </div>
            <p className="review-body">{r.body}</p>
            <div className="review-date">{r.created_at}</div>
          </article>
        ))}
      </div>
    </section>
  );
}
