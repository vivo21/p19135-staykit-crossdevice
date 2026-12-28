"use client";

// 入住人数步进器：加减按钮 44×44，中间是当前人数。
export default function GuestStepper({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="guest-row">
      <span className="guest-label">入住人数</span>
      <button
        type="button"
        className="stepper-btn"
        data-testid="guest-minus"
        aria-label="减少人数"
        onClick={() => onChange(Math.max(1, value - 1))}
      >
        −
      </button>
      <span data-testid="guest-count" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="stepper-btn"
        data-testid="guest-plus"
        aria-label="增加人数"
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        ＋
      </button>
    </div>
  );
}
