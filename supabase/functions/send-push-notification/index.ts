import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

interface PushMessage {
  to: string | string[];
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: string;
  badge?: number;
  priority?: "default" | "normal" | "high";
  channelId?: string;
}

interface RequestBody {
  user_ids: string[];
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: string;
  badge?: number;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const { user_ids, title, body, data, sound, badge }: RequestBody = await req.json()

    if (!user_ids?.length || !title || !body) {
      return new Response(
        JSON.stringify({ error: "user_ids, title, and body are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Fetch push tokens for all users
    const { data: tokens, error: tokensError } = await supabase
      .from("push_tokens")
      .select("user_id, token, device_type")
      .in("user_id", user_ids)

    if (tokensError) {
      throw tokensError
    }

    if (!tokens?.length) {
      return new Response(
        JSON.stringify({ sent: 0, message: "No push tokens found for users" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Group tokens by device type for platform-specific handling
    const expoTokens = tokens.map(t => t.token)

    // Prepare messages for Expo Push API
    const messages: PushMessage[] = expoTokens.map(token => ({
      to: token,
      title,
      body,
      data: data || {},
      sound: sound || "default",
      badge,
      priority: "high",
      channelId: "default",
    }))

    // Send to Expo Push API
    const expoResponse = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Accept-encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
    })

    const expoResult = await expoResponse.json()
    
    // Log results
    const successCount = expoResult.data?.filter((d: any) => d.status === "ok")?.length || 0
    const errorCount = expoResult.data?.filter((d: any) => d.status === "error")?.length || 0

    console.log(`Push sent: ${successCount} succeeded, ${errorCount} failed`)

    // Handle errors - remove invalid tokens
    if (errorCount > 0 && expoResult.data) {
      for (let i = 0; i < expoResult.data.length; i++) {
        const result = expoResult.data[i]
        if (result.status === "error" && result.details?.error === "DeviceNotRegistered") {
          // Remove invalid token
          await supabase
            .from("push_tokens")
            .delete()
            .eq("token", expoTokens[i])
        }
      }
    }

    return new Response(
      JSON.stringify({
        sent: successCount,
        failed: errorCount,
        details: expoResult.data,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )

  } catch (error) {
    console.error("Push notification error:", error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
