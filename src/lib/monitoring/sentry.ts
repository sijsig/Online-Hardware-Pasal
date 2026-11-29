// Sentry configuration for Next.js web app
// Only works when @sentry/nextjs is installed

let Sentry: any = null;
let isInitialized = false;

export function initSentry() {
  if (isInitialized) return;
  isInitialized = true;

  const SENTRY_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
  const SENTRY_ENV = process.env.NEXT_PUBLIC_SENTRY_ENV || "development";
  const SENTRY_RELEASE = process.env.NEXT_PUBLIC_SENTRY_RELEASE;

  if (!SENTRY_DSN) {
    console.warn("[Sentry] DSN not configured, skipping initialization");
    return;
  }

  try {
    // Dynamic import to avoid errors if not installed
    Sentry = require("@sentry/nextjs");
    
    Sentry.init({
      dsn: SENTRY_DSN,
      environment: SENTRY_ENV,
      release: SENTRY_RELEASE,
      
      tracesSampleRate: parseFloat(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE || "0.1"),
      profilesSampleRate: parseFloat(process.env.NEXT_PUBLIC_SENTRY_PROFILES_SAMPLE_RATE || "0.1"),
      
      replaysSessionSampleRate: 0.1,
      replaysOnErrorSampleRate: 1.0,
      
      integrations: [
        Sentry.replayIntegration({
          maskAllText: false,
          blockAllMedia: false,
        }),
        Sentry.browserTracingIntegration(),
      ],
      
      beforeSend(event: any, hint: any) {
        const ignoredErrors = (process.env.NEXT_PUBLIC_SENTRY_IGNORED_ERRORS || "")
          .split(",")
          .map((e: string) => e.trim())
          .filter(Boolean);
        
        if (event.exception?.values) {
          for (const exception of event.exception.values) {
            if (exception.value && ignoredErrors.some((ignored: string) => exception.value!.includes(ignored))) {
              return null;
            }
          }
        }
        
        event.tags = {
          ...event.tags,
          platform: "web",
          framework: "nextjs",
        };
        
        return event;
      },
      
      beforeSendTransaction(event: any) {
        if (event.transaction?.includes("/api/health")) {
          return null;
        }
        return event;
      },
      
      attachStacktrace: true,
    });
    
    console.log("[Sentry] Initialized", { environment: SENTRY_ENV, release: SENTRY_RELEASE });
  } catch (e) {
    console.warn("[Sentry] Failed to initialize:", e);
    Sentry = null;
  }
}

export function captureError(error: Error, context?: Record<string, unknown>) {
  if (!Sentry) return;
  Sentry.captureException(error, {
    extra: context,
  });
}

export function captureMessage(message: string, level: "fatal" | "error" | "warning" | "info" | "debug" = "info", context?: Record<string, unknown>) {
  if (!Sentry) return;
  Sentry.captureMessage(message, level, {
    extra: context,
  });
}

export function setUserContext(user: { id: string; email?: string; name?: string; role?: string } | null) {
  if (!Sentry) return;
  if (user) {
    Sentry.setUser({
      id: user.id,
      email: user.email,
      username: user.name,
      role: user.role,
    });
  } else {
    Sentry.setUser(null);
  }
}

export function addBreadcrumb(breadcrumb: any) {
  if (!Sentry) return;
  Sentry.addBreadcrumb(breadcrumb);
}

export function startTransaction(name: string, op: string) {
  if (!Sentry) return null;
  return Sentry.startTransaction({
    name,
    op,
  });
}

// Performance monitoring helpers
export function measurePerformance(name: string, fn: () => Promise<unknown>) {
  if (!Sentry) return fn();
  return Sentry.startInactiveSpan({ name, op: "function" }, fn);
}

export function measureAPICall(method: string, url: string, fn: () => Promise<Response>) {
  if (!Sentry) return fn();
  return Sentry.startInactiveSpan(
    { name: `${method} ${url}`, op: "http.client" },
    fn
  );
}
