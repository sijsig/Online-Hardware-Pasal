import { useEffect, useState, useCallback } from 'react';
import { Text, View, FlatList, TouchableOpacity, Modal, KeyboardAvoidingView, Platform, TextInput, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { AppButton, Card, Field, Notice, PageHeader, Screen, SectionTitle } from '@/src/components/ui';
import { useAuth } from '@/src/auth/auth-provider';
import { getProductReviews, getProductReviewSummary, canReviewProduct, createReview, type Review, type ReviewSummary, type CanReviewResult } from '@/src/reviews/useReviews';
import { supabase } from '@/src/lib/supabase';
import { colors, spacing } from '@/src/theme';

interface ReviewListProps {
  productId: string;
  productName: string;
}

export function ReviewList({ productId, productName }: ReviewListProps) {
  const { session } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [canReview, setCanReview] = useState<CanReviewResult>({ can_review: false, reason: '' });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [showWriteModal, setShowWriteModal] = useState(false);
  const [writeRating, setWriteRating] = useState(5);
  const [writeComment, setWriteComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async (reset = false) => {
    try {
      if (reset) {
        setLoading(true);
        setOffset(0);
      } else {
        setLoadingMore(true);
      }
      setError('');

      const [reviewsData, summaryData, canReviewData] = await Promise.all([
        getProductReviews(productId, 10, reset ? 0 : offset),
        getProductReviewSummary(productId),
        session ? canReviewProduct(productId) : Promise.resolve({ can_review: false, reason: 'Sign in to review' }),
      ]);

      if (reset) {
        setReviews(reviewsData);
      } else {
        setReviews(prev => [...prev, ...reviewsData]);
      }
      setSummary(summaryData);
      setCanReview(canReviewData);
      setHasMore(reviewsData.length === 10);
      setOffset(prev => prev + reviewsData.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load reviews');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [productId, offset, session]);

  useEffect(() => {
    loadData(true);
    if (session) {
      // Check review eligibility on mount
      canReviewProduct(productId).then(setCanReview).catch(console.error);
    }
  }, [productId]);

  const handleSubmitReview = async () => {
    if (!session) return;
    if (writeRating < 1 || writeRating > 5) return;

    setSubmitting(true);
    setError('');
    try {
      await createReview(productId, writeRating, writeComment.trim());
      setShowWriteModal(false);
      setWriteRating(5);
      setWriteComment('');
      loadData(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const renderStars = (rating: number, size: number = 16) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Text key={i} style={{ fontSize: size, color: i <= rating ? colors.amber : colors.line }}>
          ★
        </Text>
      );
    }
    return <View style={{ flexDirection: 'row' }}>{stars}</View>;
  };

  if (!session) {
    return (
      <View style={{ padding: spacing.md }}>
        <SectionTitle title="Reviews" />
        <Card>
          <Text style={{ color: colors.ink, fontWeight: '700' }}>Sign in to see reviews</Text>
          <AppButton title="Sign in" onPress={() => router.push('/login')} style={{ marginTop: spacing.sm }} />
        </Card>
      </View>
    );
  }

  if (loading && reviews.length === 0) {
    return <Notice>Loading reviews...</Notice>;
  }

  return (
    <View>
      <SectionTitle 
        title="Reviews" 
        action={summary && summary.total_reviews > 0 ? (
          <TouchableOpacity onPress={() => router.push({ pathname: '/reviews', params: { productId, productName } })}>
            <Text style={{ color: colors.green, fontWeight: '800' }}>All {summary.total_reviews} ›</Text>
          </TouchableOpacity>
        ) : null}
      />

      {summary && (
        <Card style={{ marginBottom: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: spacing.lg }}>
            <View style={{ alignItems: 'center', gap: 4 }}>
              <Text style={{ fontSize: 48, fontWeight: '900', color: colors.ink }}>{summary.avg_rating.toFixed(1)}</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{summary.total_reviews} review{summary.total_reviews !== 1 ? 's' : ''}</Text>
              {renderStars(Math.round(summary.avg_rating), 20)}
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              {[5, 4, 3, 2, 1].map((star) => (
                <View key={star} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Text style={{ width: 16, fontSize: 12, color: colors.muted }}>{star}★</Text>
                  <View style={{ flex: 1, height: 6, backgroundColor: colors.line, borderRadius: 3 }}>
                    <View
                      style={{
                        width: `${(summary[`rating_${star}` as keyof ReviewSummary] / Math.max(summary.total_reviews, 1)) * 100}%`,
                        height: '100%',
                        backgroundColor: colors.amber,
                        borderRadius: 3,
                      }}
                    />
                  </View>
                  <Text style={{ width: 30, fontSize: 11, color: colors.muted, textAlign: 'right' }}>
                    {summary[`rating_${star}` as keyof ReviewSummary]}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </Card>
      )}

      {canReview.can_review && (
        <AppButton
          title="Write a Review"
          variant="secondary"
          onPress={() => setShowWriteModal(true)}
          style={{ marginBottom: spacing.md }}
        />
      )}

      {error && <Notice tone="error">{error}</Notice>}

      {reviews.length === 0 && !loading ? (
        <Notice>No reviews yet. Be the first to review!</Notice>
      ) : (
        <FlatList
          data={reviews}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Card style={{ marginBottom: spacing.sm }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontWeight: '700', color: colors.ink }}>{item.buyer_name}</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{formatDate(item.created_at)}</Text>
              </View>
              {renderStars(item.rating, 14)}
              {item.comment && (
                <Text style={{ marginTop: 6, color: colors.ink, fontSize: 14, lineHeight: 20 }}>{item.comment}</Text>
              )}
              {item.is_verified && (
                <Text style={{ marginTop: 4, fontSize: 11, color: colors.green, fontWeight: '600' }}>✓ Verified Purchase</Text>
              )}
            </Card>
          )}
          ListFooterComponent={hasMore && !loadingMore ? (
            <TouchableOpacity onPress={() => { void loadData(); }} style={{ padding: spacing.md, alignItems: 'center' }}>
              <Text style={{ color: colors.green, fontWeight: '700' }}>Load more</Text>
            </TouchableOpacity>
          ) : loadingMore ? (
            <View style={{ padding: spacing.md, alignItems: 'center' }}>
              <Text style={{ color: colors.muted }}>Loading more...</Text>
            </View>
          ) : null}
        />
      )}

      {/* Write Review Modal */}
      <Modal visible={showWriteModal} animationType="slide" transparent={false}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <Screen>
            <PageHeader title="Write a Review" subtitle={`For ${productName}`} />
            
            <SectionTitle title="Your Rating" />
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setWriteRating(star)}
                  style={{ padding: 8 }}
                >
                  <Text style={{ 
                    fontSize: 36, 
                    color: star <= writeRating ? colors.amber : colors.line 
                  }}>★</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Field
              label="Your Comment (optional)"
              value={writeComment}
              onChangeText={setWriteComment}
              placeholder="Share your experience..."
              multiline
              numberOfLines={5}
            />

            {error && <Notice tone="error">{error}</Notice>}

            <AppButton
              title="Submit Review"
              loading={submitting}
              disabled={submitting}
              onPress={handleSubmitReview}
              style={{ marginTop: spacing.md }}
            />
            <AppButton
              title="Cancel"
              variant="quiet"
              onPress={() => { setShowWriteModal(false); setWriteRating(5); setWriteComment(''); }}
            />
          </Screen>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

export default ReviewList;
