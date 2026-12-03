import * as Sentry from "@sentry/react-native";
import Constants from "expo-constants";

const SENTRY_DSN = Constants.expoConfig?.extra?.sentryDsn || process.env.EXPO_PUBLIC_SENTRY_DSN;
const SENTRY_ENV = Constants.expoConfig?.extra?.sentryEnv || process.env.EXPO_PUBLIC_SENTRY_ENV || "development";
const SENTRY_RELEASE = Constants.expoConfig?.extra?.sentryRelease || process.env.EXPO_PUBLIC_SENTRY_RELEASE;

export function initSentry() {
  if (!SENTRY_DSN) {
    console.warn("[Sentry] DSN not configured, skipping initialization");
    return;
  }

  Sentry.init({
    dsn: SENTRY_DSN,
    environment: SENTRY_ENV,
    release: SENTRY_RELEASE,
    
    // Performance monitoring
    tracesSampleRate: parseFloat(process.env.EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE || "0.1"),
    profilesSampleRate: parseFloat(process.env.EXPO_PUBLIC_SENTRY_PROFILES_SAMPLE_RATE || "0.1"),
    
    // Enable native crash tracking
    enableNative: true,
    enableAutoSessionTracking: true,
    
    // Session replay (if available)
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1.0,
    
    // Filtering
    beforeSend(event: Sentry.ErrorEvent) {
      const ignoredErrors = (process.env.EXPO_PUBLIC_SENTRY_IGNORED_ERRORS || "")
        .split(",")
        .map((entry: string) => entry.trim())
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
        platform: "mobile",
        framework: "expo",
      };
      
      return event;
    },
    
    beforeSendTransaction(event) {
      // Filter out health check transactions
      if (event.transaction?.includes("/health")) {
        return null;
      }
      return event;
    },
    
    attachStacktrace: true,
  });
  
  console.log("[Sentry] Mobile initialized", { environment: SENTRY_ENV, release: SENTRY_RELEASE });
}

export function captureError(error: Error, context?: Record<string, unknown>) {
  Sentry.captureException(error, {
    extra: context,
  });
}

export function captureMessage(message: string, level: Sentry.SeverityLevel = "info", context?: Record<string, unknown>) {
  Sentry.captureMessage(message, {
    level,
    extra: context,
  });
}

export function setUserContext(user: { id: string; email?: string; name?: string; role?: string } | null) {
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

export function addBreadcrumb(breadcrumb: Sentry.Breadcrumb) {
  Sentry.addBreadcrumb(breadcrumb);
}

export function startTransaction(name: string, op: string) {
  return Sentry.startInactiveSpan({ name, op });
}

// Performance monitoring helpers
export function measurePerformance(name: string, fn: () => Promise<unknown>) {
  return Sentry.startSpan({ name, op: "function" }, () => fn());
}

export function measureAPICall(method: string, url: string, fn: () => Promise<Response>) {
  return Sentry.startSpan({ name: `${method} ${url}`, op: "http.client" }, () => fn());
}

// React Navigation integration helper
export function setNavigationContext(routeName: string, params?: Record<string, unknown>) {
  Sentry.setTag("route", routeName);
  if (params) {
    Sentry.setContext("navigation_params", params);
  }
}
