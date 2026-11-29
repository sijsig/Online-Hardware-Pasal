import { supabase } from '@/src/lib/supabase';
import { getFriendlyError } from '@/src/marketplace';

export type Review = {
  id: string;
  rating: number;
  comment: string;
  created_at: string;
  buyer_name: string;
  buyer_avatar: string | null;
  is_verified: boolean;
};

export type ReviewSummary = {
  avg_rating: number;
  total_reviews: number;
  rating_1: number;
  rating_2: number;
  rating_3: number;
  rating_4: number;
  rating_5: number;
};

export type CanReviewResult = {
  can_review: boolean;
  reason: string;
};

/**
 * Get product reviews with pagination
 */
export async function getProductReviews(
  productId: string,
  limit: number = 20,
  offset: number = 0
): Promise<Review[]> {
  const { data, error } = await supabase.rpc('get_product_reviews', {
    p_product_id: productId,
    p_limit: limit,
    p_offset: offset,
  });
  if (error) throw error;
  return (data ?? []) as Review[];
}

/**
 * Get product review summary
 */
export async function getProductReviewSummary(productId: string): Promise<ReviewSummary> {
  const { data, error } = await supabase.rpc('get_product_review_summary', {
    p_product_id: productId,
  });
  if (error) throw error;
  return (data?.[0] ?? {
    avg_rating: 0,
    total_reviews: 0,
    rating_1: 0,
    rating_2: 0,
    rating_3: 0,
    rating_4: 0,
    rating_5: 0,
  }) as ReviewSummary;
}

/**
 * Check if user can review a product
 */
export async function canReviewProduct(productId: string): Promise<CanReviewResult> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { can_review: false, reason: 'Please sign in to review' };

  const { data, error } = await supabase.rpc('can_review_product', {
    p_product_id: productId,
    p_buyer_id: user.id,
  });
  if (error) throw error;
  return (data?.[0] ?? { can_review: false, reason: 'Unknown error' }) as CanReviewResult;
}

/**
 * Create a review
 */
export async function createReview(
  productId: string,
  rating: number,
  comment: string
): Promise<string> {
  const { data, error } = await supabase.rpc('create_review', {
    p_product_id: productId,
    p_rating: rating,
    p_comment: comment || null,
  });
  if (error) throw error;
  return data as string;
}

/**
 * Get user's reviews
 */
export async function getUserReviews(): Promise<Review[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('reviews')
    .select('id, rating, comment, created_at, product_id, products(name)')
    .eq('buyer_id', user.id)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []).map((r: any) => ({
    ...r,
    buyer_name: 'You',
    is_verified: true,
  })) as Review[];
}

export default {
  getProductReviews,
  getProductReviewSummary,
  canReviewProduct,
  createReview,
  getUserReviews,
};
