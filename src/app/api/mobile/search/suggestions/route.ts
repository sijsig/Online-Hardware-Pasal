import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface SearchSuggestion {
  product_id: string;
  product_name: string;
  brand: string | null;
  model: string | null;
  category_slug: string | null;
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q");
    const limit = parseInt(searchParams.get("limit") || "10");
    
    if (!query || query.trim().length < 2) {
      return NextResponse.json({ success: true, data: [] });
    }
    
    const { data, error } = await supabase.rpc('search_product_suggestions', {
      p_query: query.trim(),
      p_limit: limit,
    });
    
    if (error) throw error;
    
    const suggestions = (data ?? []) as SearchSuggestion[];
    
    return NextResponse.json({
      success: true,
      data: suggestions.map(s => ({
        id: s.product_id,
        name: s.product_name,
        brand: s.brand,
        model: s.model,
        category_slug: s.category_slug,
        display: `${s.product_name}${s.brand ? ` · ${s.brand}` : ''}${s.model ? ` · ${s.model}` : ''}`,
      })),
    });
  } catch (error) {
    console.error("Search suggestions error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch suggestions" },
      { status: 500 }
    );
  }
}
