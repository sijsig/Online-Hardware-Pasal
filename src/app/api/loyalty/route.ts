import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get loyalty profile using the RPC function
    const { data: profile, error } = await supabase.rpc('get_loyalty_profile', {
      p_user_id: user.id,
    });

    if (error) {
      // If profile doesn't exist, create it
      if (error.code === 'PGRST116' || error.message.includes('no rows')) {
        const { data: newProfile, error: createError } = await supabase
          .from('loyalty_profiles')
          .insert({ user_id: user.id, points: 0, total_spent: 0, orders_count: 0 })
          .select()
          .single();

        if (createError) throw createError;

        // Get tier info for new profile
        const { data: tierData } = await supabase
          .from('loyalty_tiers')
          .select('*')
          .order('min_points', { ascending: true })
          .limit(1);

        return NextResponse.json({
          success: true,
          data: {
            profile: {
              user_id: newProfile.user_id,
              points: 0,
              tier_id: tierData?.[0]?.id || 'bronze',
              tier_name: tierData?.[0]?.name || 'Bronze',
              total_spent: 0,
              orders_count: 0,
              next_tier_threshold: tierData?.[1]?.min_points || 5000,
              next_tier_name: tierData?.[1]?.name || 'Silver',
              tier_benefits: tierData?.[0]?.benefits || [],
            },
            pointsHistory: [],
          },
        });
      }
      throw error;
    }

    // Get points history
    const { data: pointsHistory, error: historyError } = await supabase
      .from('loyalty_points')
      .select('id, type, points, balance_after, description, created_at, metadata')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (historyError) throw historyError;

    return NextResponse.json({
      success: true,
      data: {
        profile: profile?.[0] || null,
        pointsHistory: pointsHistory || [],
      },
    });
  } catch (error) {
    console.error("Loyalty GET error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch loyalty profile" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { action, referral_code, points, description } = body;

    if (action === 'apply_referral') {
      if (!referral_code) {
        return NextResponse.json({ error: "Referral code is required" }, { status: 400 });
      }

      const { data, error } = await supabase.rpc('apply_referral_code', {
        p_referral_code: referral_code,
        p_referred_id: user.id,
      });

      if (error) throw error;

      return NextResponse.json({
        success: true,
        data: data?.[0] || { success: false },
      });
    }

    if (action === 'redeem') {
      if (!points || points <= 0) {
        return NextResponse.json({ error: "Invalid points amount" }, { status: 400 });
      }

      const { data, error } = await supabase.rpc('redeem_loyalty_points', {
        p_points: points,
        p_description: description || 'Points redemption',
        p_user_id: user.id,
      });

      if (error) throw error;

      return NextResponse.json({
        success: true,
        data: data?.[0] || { success: false },
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Loyalty POST error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to process loyalty action" },
      { status: 500 }
    );
  }
}
