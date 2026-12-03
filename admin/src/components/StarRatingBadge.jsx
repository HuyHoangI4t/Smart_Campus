import React from 'react';
import { Star } from 'lucide-react';

export function getRatingText(rating) {
  const num = Number(rating);
  if (!num || num < 1) return 'Chưa đánh giá';
  if (num >= 5) return 'Rất hài lòng';
  if (num === 4) return 'Hài lòng';
  if (num === 3) return 'Bình thường';
  return 'Chưa hài lòng';
}

export function StarRatingBadge({ rating, compact = false, showLabel = false }) {
  const numeric = Number(rating);
  const hasRating = Number.isFinite(numeric) && numeric >= 1;
  const clamped = hasRating ? Math.min(5, Math.max(1, Math.round(numeric))) : 0;

  if (!hasRating) {
    return (
      <span className="text-[11px] font-medium text-slate-400 italic">
        Chưa đánh giá
      </span>
    );
  }

  return (
    <div
      className="inline-flex items-center gap-1.5 flex-wrap"
      title={`Đánh giá: ${clamped}/5 sao (${getRatingText(clamped)})`}
    >
      <div className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${
              star <= clamped
                ? 'fill-amber-400 text-amber-400'
                : 'fill-slate-200 text-slate-200'
            }`}
          />
        ))}
      </div>
      <span
        className={`${
          compact ? 'text-[10px]' : 'text-xs'
        } font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md tabular-nums`}
      >
        {clamped}/5
      </span>
      {showLabel && (
        <span className="text-xs font-semibold text-slate-500">
          ({getRatingText(clamped)})
        </span>
      )}
    </div>
  );
}
