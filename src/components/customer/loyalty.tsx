"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface LoyaltyTier {
  id: string;
  name: string;
  min_points: number;
  points_per_100_npr: number;
  benefits: string[];
  sort_order: number;
}

interface LoyaltyProfile {
  user_id: string;
  points: number;
  tier_id: string;
  tier_name: string;
  total_spent: number;
  orders_count: number;
  next_tier_threshold: number;
  next_tier_name: string | null;
  tier_benefits: string[];
}

interface PointsHistory {
  id: number;
  type: string;
  points: number;
  balance_after: number;
  description: string;
  created_at: string;
  metadata: Record<string, unknown>;
}

interface LoyaltyData {
  profile: LoyaltyProfile | null;
  pointsHistory: PointsHistory[];
}

const TIER_ICONS: Record<string, string> = {
  bronze: '🥉',
  silver: '🥈',
  gold: '🥇',
  platinum: '💎',
};

const TIER_COLORS: Record<string, string> = {
  bronze: '#cd7f32',
  silver: '#c0c0c0',
  gold: '#ffd700',
  platinum: '#e5e4e2',
};

const TIER_LABELS: Record<string, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
};

interface LoyaltyProps {
  onClose?: () => void;
}

export function Loyalty({ onClose }: LoyaltyProps) {
  const [data, setData] = useState<LoyaltyData>({ profile: null, pointsHistory: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [referralResult, setReferralResult] = useState<{ success: boolean; message: string } | null>(null);

  const fetchLoyalty = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/loyalty");
      const result = await response.json();

      if (!result.success) throw new Error(result.error);

      setData(result.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load loyalty data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLoyalty();
  }, []);

  const handleApplyReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!referralCode.trim()) return;

    try {
      const response = await fetch("/api/loyalty", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "apply_referral", referral_code: referralCode }),
      });

      const result = await response.json();
      if (!result.success) throw new Error(result.error);

      setReferralResult({ success: result.data.success, message: result.data.message || "Referral applied!" });
      if (result.data.success) {
        setReferralCode("");
        fetchLoyalty(); // Refresh to show new points
      }
    } catch (e) {
      setReferralResult({ success: false, message: e instanceof Error ? e.message : "Failed to apply referral code" });
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'earned': return 'text-green-600';
      case 'redeemed': return 'text-red-600';
      case 'referral_bonus': return 'text-purple-600';
      case 'signup_bonus': return 'text-blue-600';
      default: return 'text-gray-600';
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'earned': return 'Earned';
      case 'redeemed': return 'Redeemed';
      case 'referral_bonus': return 'Referral Bonus';
      case 'signup_bonus': return 'Signup Bonus';
      case 'expired': return 'Expired';
      case 'adjusted': return 'Adjusted';
      default: return type;
    }
  };

  const profile = data.profile;
  const pointsHistory = data.pointsHistory;

  if (loading && !profile) {
    return (
      <div className="py-8 text-center text-gray-500">
        Loading your loyalty status...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Unable to load loyalty data.</p>
        {onClose && (
          <button
            onClick={onClose}
            className="mt-4 text-orange-600 hover:text-orange-700 font-medium"
          >
            Close
          </button>
        )}
      </div>
    );
  }

  const nextTierProgress = profile.next_tier_name
    ? Math.min(100, ((profile.points - getTierThreshold(profile.tier_id)) / (profile.next_tier_threshold - getTierThreshold(profile.tier_id))) * 100)
    : 100;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Loyalty Program</h2>
        {onClose && (
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl p-1"
            aria-label="Close"
          >
            ×
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-700">
          {error}
        </div>
      )}

      {/* Current Tier Card */}
      <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-2xl border border-orange-200 p-6">
        <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full bg-white shadow-lg flex items-center justify-center text-4xl">
              {TIER_ICONS[profile.tier_id] ?? '🏆'}
            </div>
            <div>
              <div className="flex items-center gap-3">
                <span className="text-3xl font-bold text-gray-900 text-uppercase tracking-wide">
                  {TIER_LABELS[profile.tier_id] || profile.tier_id}
                </span>
                <span
                  className="px-3 py-1 rounded-full text-sm font-medium text-white"
                  style={{ backgroundColor: TIER_COLORS[profile.tier_id] || '#f97316' }}
                >
                  TIER
                </span>
              </div>
              <p className="text-gray-600 mt-1">{profile.points.toLocaleString()} points</p>
            </div>
          </div>
          
          <div className="text-right md:text-left">
            <p className="text-2xl font-bold text-gray-900">Rs. {(profile.total_spent / 100).toLocaleString()}</p>
            <p className="text-sm text-gray-500">Total spent</p>
            <p className="text-sm text-gray-500 mt-1">{profile.orders_count} order{profile.orders_count !== 1 ? 's' : ''} placed</p>
          </div>
        </div>
      </div>

      {/* Progress to Next Tier */}
      {profile.next_tier_name ? (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold text-gray-900">Progress to Next Tier</h3>
            <span
              className="px-3 py-1 rounded-full text-sm font-medium"
              style={{ backgroundColor: TIER_COLORS[profile.next_tier_name] + '20', color: TIER_COLORS[profile.next_tier_name] }}
            >
              {TIER_ICONS[profile.next_tier_name]} {TIER_LABELS[profile.next_tier_name]}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-gray-600">{profile.points.toLocaleString()} / {profile.next_tier_threshold.toLocaleString()} points</span>
            <span className="font-semibold text-gray-900">{Math.round(nextTierProgress)}%</span>
          </div>
          <div className="h-3 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${nextTierProgress}%`,
                backgroundColor: TIER_COLORS[profile.next_tier_name] || '#f97316',
              }}
            />
          </div>
          <p className="mt-2 text-sm text-gray-500">
            {Math.max(0, profile.next_tier_threshold - profile.points).toLocaleString()} points to {TIER_LABELS[profile.next_tier_name]}
          </p>
        </div>
      ) : (
        <div className="bg-gradient-to-r from-yellow-50 to-amber-50 rounded-xl border border-yellow-200 p-6 text-center">
          <div className="text-4xl mb-2">🎉</div>
          <h3 className="text-xl font-bold text-gray-900">Maximum Tier Reached!</h3>
          <p className="text-gray-600 mt-1">You're a {TIER_LABELS[profile.tier_id]} member with all benefits unlocked.</p>
        </div>
      )}

      {/* Your Benefits */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <span style={{ color: TIER_COLORS[profile.tier_id] || '#f97316' }}>✦</span>
          Your {TIER_LABELS[profile.tier_id]} Benefits
        </h3>
        <ul className="space-y-3">
          {profile.tier_benefits.map((benefit, i) => (
            <li key={i} className="flex items-start gap-3 text-gray-700">
              <span className="text-green-600 font-bold mt-0.5">✓</span>
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* All Tiers Comparison */}
      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">All Tiers</h3>
        <div className="space-y-3">
          {['bronze', 'silver', 'gold', 'platinum'].map((tierId) => {
            const isCurrent = tierId === profile.tier_id;
            const threshold = getTierThreshold(tierId);
            return (
              <div
                key={tierId}
                className={`flex items-center gap-4 p-4 rounded-lg border transition-all ${
                  isCurrent
                    ? 'bg-orange-50 border-2'
                    : 'bg-gray-50 border'
                }`}
                style={{ borderColor: isCurrent ? TIER_COLORS[tierId] || '#f97316' : '#e5e7eb' }}
              >
                <span className="text-2xl">{TIER_ICONS[tierId]}</span>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900 capitalize">{TIER_LABELS[tierId]}</span>
                    {isCurrent && (
                      <span className="px-2 py-0.5 text-xs font-medium text-white rounded" style={{ backgroundColor: TIER_COLORS[tierId] || '#f97316' }}>
                        Current
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500">{threshold.toLocaleString()}+ points to reach</p>
                </div>
                <div className="text-right text-sm text-gray-500">
                  {tierId === 'platinum' ? 'Max Tier' : `Next: ${TIER_LABELS[getNextTier(tierId)]}`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Referral Section */}
      <div className="bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl border border-purple-200 p-6">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-2xl">🎁</span>
          <h3 className="text-lg font-semibold text-gray-900">Refer Friends, Earn Points</h3>
        </div>
        <p className="text-gray-600 mb-4">Share your referral code. You get 500 points, they get 200 points when they sign up!</p>
        <button
          onClick={() => setShowReferralModal(true)}
          className="bg-purple-600 text-white px-6 py-2.5 rounded-lg font-medium hover:bg-purple-700 transition-colors"
        >
          Enter Referral Code
        </button>
      </div>

      {/* Points History */}
      {pointsHistory.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Points History</h3>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {pointsHistory.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold"
                    style={{
                      backgroundColor: getTypeColor(entry.type) + '20',
                      color: getTypeColor(entry.type),
                    }}
                  >
                    {entry.points > 0 ? '+' : ''}{entry.points}
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{getTypeLabel(entry.type)}</p>
                    <p className="text-sm text-gray-500">{formatDate(entry.created_at)}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-gray-900" style={{ color: getTypeColor(entry.type) }}>
                    {entry.points > 0 ? '+' : ''}{entry.points} pts
                  </p>
                  <p className="text-sm text-gray-500">Balance: {entry.balance_after.toLocaleString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Referral Modal */}
      {showReferralModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-2xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">Enter Referral Code</h3>
                <button
                  onClick={() => { setShowReferralModal(false); setReferralResult(null); }}
                  className="text-gray-400 hover:text-gray-600 text-2xl"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleApplyReferral} className="space-y-4">
                <div>
                  <label htmlFor="loyalty-referral-code" className="block text-sm font-medium text-gray-700 mb-2">Referral Code</label>
                  <input
                    id="loyalty-referral-code"
                    type="text"
                    value={referralCode}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                    placeholder="ABCD1234"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-uppercase"
                    maxLength={8}
                    required
                  />
                </div>

                {referralResult && (
                  <div className={`p-3 rounded-lg text-sm ${referralResult.success ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                    {referralResult.message}
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    className="flex-1 bg-purple-600 text-white py-3 rounded-lg font-medium hover:bg-purple-700"
                  >
                    Apply Code
                  </button>
                  <button
                    type="button"
                    onClick={() => { setShowReferralModal(false); setReferralCode(''); setReferralResult(null); }}
                    className="flex-1 border border-gray-300 text-gray-700 py-3 rounded-lg font-medium hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {onClose && (
        <div className="text-center pt-4">
          <button
            onClick={onClose}
            className="text-orange-600 hover:text-orange-700 font-medium"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}

function getTierThreshold(tierId: string): number {
  const thresholds: Record<string, number> = { bronze: 0, silver: 5000, gold: 15000, platinum: 50000 };
  return thresholds[tierId] ?? 0;
}

function getNextTier(tierId: string): string {
  const order = ['bronze', 'silver', 'gold', 'platinum'];
  const idx = order.indexOf(tierId);
  return order[idx + 1] ?? 'platinum';
}
