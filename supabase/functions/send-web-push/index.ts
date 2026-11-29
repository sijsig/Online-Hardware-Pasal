import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"
import { WebPush } from "https://deno.land/x/web_push@0.10.0/mod.ts"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

interface RequestBody {
  user_ids: string[];
  title: string;
  body: string;
  data?: Record<string, any>;
  icon?: string;
  badge?: string;
  url?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY")!
    const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY")!
    const vapidSubject = Deno.env.get("VAPID_SUBJECT") || "mailto:support@hardwareonlinepasal.com"

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const { user_ids, title, body, data, icon, badge, url }: RequestBody = await req.json()

    if (!user_ids?.length || !title || !body) {
      return new Response(
        JSON.stringify({ error: "user_ids, title, and body are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    if (!vapidPublicKey || !vapidPrivateKey) {
      return new Response(
        JSON.stringify({ error: "VAPID keys not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Configure WebPush with VAPID
    const webPush = new WebPush({
      vapidDetails: {
        subject: vapidSubject,
        publicKey: vapidPublicKey,
        privateKey: vapidPrivateKey,
      },
    })

    // Fetch subscriptions for all users
    const { data: subscriptions, error: subError } = await supabase
      .from("web_push_subscriptions")
      .select("user_id, endpoint, p256dh_key, auth_key")
      .in("user_id", user_ids)

    if (subError) throw subError

    if (!subscriptions?.length) {
      return new Response(
        JSON.stringify({ sent: 0, message: "No web push subscriptions found for users" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      )
    }

    // Prepare notification payload
    const payload = JSON.stringify({
      title,
      body,
      data: data || {},
      icon: icon || "/icons/icon-192.png",
      badge: badge || "/icons/badge-72.png",
      url: url || "/",
      actions: [
        { action: "open", title: "Open" },
        { action: "dismiss", title: "Dismiss" },
      ],
      tag: data?.type || "default",
      renotify: true,
      requireInteraction: true,
    })

    // Send to all subscriptions
    const results = []
    const updates = []

    for (const sub of subscriptions) {
      try {
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh_key,
            auth: sub.auth_key,
          },
        }

        await webPush.sendNotification(pushSubscription, payload)
        
        results.push({ user_id: sub.user_id, endpoint: sub.endpoint, status: "sent" })
      } catch (error: any) {
        console.error(`Failed to send to ${sub.endpoint}:`, error)
        
        // If subscription is invalid (410 Gone), remove it
        if (error.statusCode === 410 || error.message?.includes("410")) {
          updates.push(
            supabase
              .from("web_push_subscriptions")
              .delete()
              .eq("endpoint", sub.endpoint)
          )
        }
        
        results.push({ user_id: sub.user_id, endpoint: sub.endpoint, status: "failed", error: error.message })
      }
    }

    // Execute cleanup updates
    if (updates.length > 0) {
      await Promise.all(updates)
    }

    const sent = results.filter(r => r.status === "sent").length
    const failed = results.filter(r => r.status === "failed").length

    return new Response(
      JSON.stringify({ sent, failed, results }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )

  } catch (error) {
    console.error("Web push error:", error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})
