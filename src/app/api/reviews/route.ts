import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    const { searchParams } = new URL(request.url);
    const productId = searchParams.get("product_id");
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = parseInt(searchParams.get("offset") || "0");

    if (!productId) {
      return NextResponse.json({ error: "product_id is required" }, { status: 400 });
    }

    // Get reviews with buyer info
    const { data: reviews, error } = await supabase.rpc('get_product_reviews', {
      p_product_id: productId,
      p_limit: limit,
      p_offset: offset,
    });

    if (error) throw error;

    // Get review summary
    const { data: summary, error: summaryError } = await supabase.rpc('get_product_review_summary', {
      p_product_id: productId,
    });

    if (summaryError) throw summaryError;

    return NextResponse.json({
      success: true,
      data: {
        reviews: reviews || [],
        summary: summary?.[0] || {
          avg_rating: 0,
          total_reviews: 0,
          rating_1: 0,
          rating_2: 0,
          rating_3: 0,
          rating_4: 0,
          rating_5: 0,
        },
      },
    });
  } catch (error) {
    console.error("Reviews GET error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch reviews" },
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
    const { product_id, rating, comment } = body;

    if (!product_id || !rating) {
      return NextResponse.json({ error: "product_id and rating are required" }, { status: 400 });
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json({ error: "Rating must be between 1 and 5" }, { status: 400 });
    }

    const { data, error } = await supabase.rpc('create_review', {
      p_product_id: product_id,
      p_rating: rating,
      p_comment: comment || null,
    });

    if (error) {
      if (error.message.includes('already reviewed')) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      if (error.message.includes('can only review')) {
        return NextResponse.json({ error: error.message }, { status: 403 });
      }
      throw error;
    }

    return NextResponse.json({
      success: true,
      data: { review_id: data },
    });
  } catch (error) {
    console.error("Reviews POST error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create review" },
      { status: 500 }
    );
  }
}
