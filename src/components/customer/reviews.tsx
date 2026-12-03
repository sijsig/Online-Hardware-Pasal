"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface Review {
  id: string;
  rating: number;
  comment: string;
  created_at: string;
  buyer_name: string;
  is_verified: boolean;
}

interface ReviewSummary {
  avg_rating: number;
  total_reviews: number;
  rating_1: number;
  rating_2: number;
  rating_3: number;
  rating_4: number;
  rating_5: number;
}

interface ReviewsProps {
  productId: string;
  productName?: string;
}

export function Reviews({ productId, productName }: ReviewsProps) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showWriteModal, setShowWriteModal] = useState(false);
  const [writeRating, setWriteRating] = useState(5);
  const [writeComment, setWriteComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const fetchReviews = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/reviews?product_id=${productId}&limit=20&offset=0`);
      const data = await response.json();
      
      if (!data.success) throw new Error(data.error);
      
      setReviews(data.data.reviews);
      setSummary(data.data.summary);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load reviews");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [productId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (writeRating < 1 || writeRating > 5) return;

    setSubmitting(true);
    setSubmitError("");

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: productId,
          rating: writeRating,
          comment: writeComment.trim(),
        }),
      });

      const data = await response.json();
      if (!data.success) throw new Error(data.error);

      setShowWriteModal(false);
      setWriteRating(5);
      setWriteComment("");
      fetchReviews();
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Failed to submit review");
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  };

  const renderStars = (rating: number, size = 20) => {
    return (
      <span style={{ fontSize: size, letterSpacing: 2 }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star} style={{ color: star <= rating ? "#fbbf24" : "#d1d5db" }}>
            ★
          </span>
        ))}
      </span>
    );
  };

  if (loading && !summary) {
    return (
      <div className="py-8 text-center text-gray-500">
        Loading reviews...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <h2 className="text-xl font-bold text-gray-900">Reviews</h2>

      {summary && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex flex-col md:flex-row gap-8 items-center md:items-start">
            <div className="text-center md:text-left">
              <div className="text-5xl font-bold text-gray-900">{summary.avg_rating.toFixed(1)}</div>
              <div className="text-sm text-gray-500">{summary.total_reviews} review{summary.total_reviews !== 1 ? "s" : ""}</div>
              <div className="mt-2">{renderStars(Math.round(summary.avg_rating), 28)}</div>
            </div>
            <div className="flex-1 space-y-2">
              {[5, 4, 3, 2, 1].map((star) => (
                <div key={star} className="flex items-center gap-3">
                  <span className="w-10 text-sm text-gray-500 text-right">{star}★</span>
                  <div className="flex-1 h-3 bg-gray-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-500 rounded-full transition-all duration-300"
                      style={{ width: `${(summary[`rating_${star}` as keyof ReviewSummary] / Math.max(summary.total_reviews, 1)) * 100}%` }}
                    />
                  </div>
                  <span className="w-12 text-sm text-gray-500 text-right">
                    {summary[`rating_${star}` as keyof ReviewSummary]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {reviews.length === 0 && !loading ? (
          <div className="text-center py-12 text-gray-500">
            <p className="text-lg">No reviews yet</p>
            <p className="text-sm">Be the first to review this product!</p>
          </div>
        ) : (
          reviews.map((review) => (
            <div key={review.id} className="bg-white rounded-xl border border-gray-200 p-5">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <p className="font-semibold text-gray-900">{review.buyer_name}</p>
                  <p className="text-sm text-gray-500">{formatDate(review.created_at)}</p>
                </div>
                <div className="text-amber-500">{renderStars(review.rating, 18)}</div>
              </div>
              {review.comment && (
                <p className="text-gray-700 leading-relaxed">{review.comment}</p>
              )}
              {review.is_verified && (
                <p className="mt-3 text-sm text-green-600 font-medium">✓ Verified Purchase</p>
              )}
            </div>
          ))
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Write Review Modal */}
      {showWriteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Write a Review</h3>
                <button
                  onClick={() => setShowWriteModal(false)}
                  className="text-gray-400 hover:text-gray-600 text-2xl"
                >
                  ×
                </button>
              </div>

              {productName && <p className="text-sm text-gray-500 mb-6">For {productName}</p>}

              <div className="mb-6">
                <p id="review-rating-label" className="block text-sm font-medium text-gray-700 mb-3">Your Rating</p>
                <div className="flex justify-center gap-2" role="group" aria-labelledby="review-rating-label">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setWriteRating(star)}
                      aria-label={`${star} star${star === 1 ? "" : "s"}`}
                      aria-pressed={writeRating === star}
                      className="p-2"
                    >
                      <span
                        style={{
                          fontSize: 36,
                          color: star <= writeRating ? "#fbbf24" : "#d1d5db",
                        }}
                      >
                        ★
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mb-6">
                <label htmlFor="review-comment" className="block text-sm font-medium text-gray-700 mb-2">Your Comment (optional)</label>
                <textarea
                  id="review-comment"
                  value={writeComment}
                  onChange={(e) => setWriteComment(e.target.value)}
                  placeholder="Share your experience..."
                  rows={4}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                />
              </div>

              {submitError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  {submitError}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="flex-1 bg-orange-600 text-white py-3 rounded-lg font-medium hover:bg-orange-700 disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit Review"}
                </button>
                <button
                  onClick={() => {
                    setShowWriteModal(false);
                    setWriteRating(5);
                    setWriteComment("");
                  }}
                  className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-lg font-medium hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
