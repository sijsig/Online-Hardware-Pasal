import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

interface QueuedNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  data: Record<string, any>;
  sound: string;
  badge: number | null;
}

interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  sound?: string;
  badge?: number;
  priority?: "default" | "normal" | "high";
  channelId?: string;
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

    // Parse optional limit parameter
    const url = new URL(req.url)
    const limit = parseInt(url.searchParams.get("limit") || "50", 10)

    // Fetch pending notifications
    const { data: notifications, error: fetchError } = await supabase
      .from("notification_queue")
      .select("*")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(limit)

    if (fetchError) {
      throw fetchError
    }

    if (!notifications?.length) {
      return new Response(
        JSON.stringify({ processed: 0, message: "No pending notifications" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Group notifications by user to fetch tokens once per user
    const userIds = [...new Set(notifications.map(n => n.user_id))]
    
    // Fetch push tokens for all users
    const { data: tokens, error: tokensError } = await supabase
      .from("push_tokens")
      .select("user_id, token")
      .in("user_id", userIds)

    if (tokensError) {
      throw tokensError
    }

    // Map user_id -> tokens
    const userTokens = new Map<string, string[]>()
    for (const token of tokens || []) {
      if (!userTokens.has(token.user_id)) {
        userTokens.set(token.user_id, [])
      }
      userTokens.get(token.user_id)!.push(token.token)
    }

    // Process each notification
    const results = []
    const updates = []

    for (const notification of notifications as QueuedNotification[]) {
      const userTokensList = userTokens.get(notification.user_id) || []
      
      if (userTokensList.length === 0) {
        // No tokens for this user - mark as failed
        updates.push(
          supabase
            .from("notification_queue")
            .update({ 
              status: "failed", 
              last_error: "No push tokens registered for user",
              attempts: notification.attempts + 1,
            })
            .eq("id", notification.id)
        )
        results.push({ id: notification.id, status: "failed", reason: "No tokens" })
        continue
      }

      // Prepare messages for all user's devices
      const messages: PushMessage[] = userTokensList.map(token => ({
        to: token,
        title: notification.title,
        body: notification.body,
        data: notification.data,
        sound: notification.sound,
        badge: notification.badge ?? undefined,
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
      
      let successCount = 0
      let hasDeviceNotRegistered = false

      if (expoResult.data) {
        for (let i = 0; i < expoResult.data.length; i++) {
          const result = expoResult.data[i]
          if (result.status === "ok") {
            successCount++
          } else if (result.details?.error === "DeviceNotRegistered") {
            hasDeviceNotRegistered = true
            // Remove invalid token
            await supabase
              .from("push_tokens")
              .delete()
              .eq("token", userTokensList[i])
          }
        }
      }

      if (successCount > 0) {
        // Mark as sent
        updates.push(
          supabase
            .from("notification_queue")
            .update({ 
              status: "sent", 
              sent_at: new Date().toISOString(),
            })
            .eq("id", notification.id)
        )
        results.push({ id: notification.id, status: "sent", devices: successCount })
      } else {
        // Mark as failed
        updates.push(
          supabase
            .from("notification_queue")
            .update({ 
              status: "failed", 
              last_error: expoResult.data?.[0]?.details?.error || "Unknown error",
              attempts: notification.attempts + 1,
            })
            .eq("id", notification.id)
        )
        results.push({ id: notification.id, status: "failed", reason: expoResult.data?.[0]?.details?.error })
      }

      // Clean up invalid tokens if any
      if (hasDeviceNotRegistered) {
        console.log(`Cleaned up DeviceNotRegistered tokens for user ${notification.user_id}`)
      }
    }

    // Execute all updates
    await Promise.all(updates)

    const sent = results.filter(r => r.status === "sent").length
    const failed = results.filter(r => r.status === "failed").length

    return new Response(
      JSON.stringify({ processed: results.length, sent, failed, results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )

  } catch (error) {
    console.error("Process notification queue error:", error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
