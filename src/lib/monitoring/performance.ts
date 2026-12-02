"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

interface PerformanceOptions {
  metricType: "page_load" | "api_request" | "database_query" | "render" | "navigation" | "custom";
  name: string;
  value: number;
  url?: string;
  method?: string;
  metadata?: Record<string, unknown>;
}

// Standalone function to log performance metric
export async function logPerformanceMetric(options: PerformanceOptions) {
  if (typeof window === "undefined") return;
  try {
    const supabase = createClient();
    await supabase.rpc('log_performance_metric', {
      p_metric_type: options.metricType,
      p_name: options.name,
      p_value: options.value,
      p_unit: "ms",
      p_url: options.url || window.location.href,
      p_method: options.method,
      p_status_code: (options.metadata?.status_code as number | null) ?? undefined,
      p_metadata: options.metadata ? JSON.parse(JSON.stringify(options.metadata)) : undefined,
    });
  } catch (e) {
    console.warn("[Performance] Failed to log metric:", e);
  }
}

export function usePerformanceMonitoring() {
  const navigationTimingRef = useRef<PerformanceNavigationTiming | null>(null);

  // Measure page load performance
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Use Navigation Timing API
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === "navigation") {
          const navEntry = entry as PerformanceNavigationTiming;
          navigationTimingRef.current = navEntry;
          
          // Log page load metrics
          logPageLoadMetrics(navEntry);
        }
      }
    });

    observer.observe({ entryTypes: ["navigation"] });
    return () => observer.disconnect();
  }, []);

  const measureAsync = async <T>(
    name: string,
    fn: () => Promise<T>,
    metricType: PerformanceOptions["metricType"] = "custom",
    metadata?: Record<string, unknown>
  ): Promise<T> => {
    const start = performance.now();
    try {
      const result = await fn();
      const duration = performance.now() - start;
      await logPerformanceMetric({ metricType, name, value: duration, metadata: { ...metadata, success: true } });
      return result;
    } catch (error) {
      const duration = performance.now() - start;
      await logPerformanceMetric({ metricType, name, value: duration, metadata: { ...metadata, success: false, error: String(error) } });
      throw error;
    }
  };

  const measureSync = <T>(
    name: string,
    fn: () => T,
    metricType: PerformanceOptions["metricType"] = "custom",
    metadata?: Record<string, unknown>
  ): T => {
    const start = performance.now();
    try {
      const result = fn();
      const duration = performance.now() - start;
      logPerformanceMetric({ metricType, name, value: duration, metadata: { ...metadata, success: true } });
      return result;
    } catch (error) {
      const duration = performance.now() - start;
      logPerformanceMetric({ metricType, name, value: duration, metadata: { ...metadata, success: false, error: String(error) } });
      throw error;
    }
  };

  return { logPerformanceMetric, measureAsync, measureSync };
}

// Helper to log page load metrics from Navigation Timing API
async function logPageLoadMetrics(entry: PerformanceNavigationTiming) {
  const isSecure = entry.secureConnectionStart > 0;
  const tlsTime = isSecure ? entry.connectEnd - entry.secureConnectionStart : 0;
  
  const metrics = [
    { name: "page_load_total", value: entry.loadEventEnd - entry.fetchStart },
    { name: "dns_lookup", value: entry.domainLookupEnd - entry.domainLookupStart },
    { name: "tcp_connection", value: entry.connectEnd - entry.connectStart },
    { name: "tls_handshake", value: tlsTime },
    { name: "ttfb", value: entry.responseStart - entry.requestStart },
    { name: "content_download", value: entry.responseEnd - entry.responseStart },
    { name: "dom_processing", value: entry.domComplete - entry.domInteractive },
    { name: "dom_interactive", value: entry.domInteractive - entry.fetchStart },
    { name: "first_paint", value: 0 },
  ];

  // Get paint timing
  const paintEntries = performance.getEntriesByType("paint");
  for (const paint of paintEntries) {
    if (paint.name === "first-paint") {
      metrics.find(m => m.name === "first_paint")!.value = paint.startTime;
    }
  }

  for (const metric of metrics) {
    if (metric.value > 0) {
      await logPerformanceMetric({ metricType: "page_load", name: metric.name, value: metric.value, url: window.location.href });
    }
  }
}

// Hook for measuring component render time
export function useRenderTime(componentName: string) {
  const renderCount = useRef(0);
  const startTime = useRef(performance.now());

  useEffect(() => {
    renderCount.current += 1;
    const duration = performance.now() - startTime.current;
    startTime.current = performance.now();
    
    if (renderCount.current > 1) { // Skip initial mount
      logPerformanceMetric({ metricType: "render", name: componentName, value: duration, url: window.location.href });
    }
  });
}

// Web Vitals measurement
export function useWebVitals() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    // LCP - Largest Contentful Paint
    const lcpObserver = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const lastEntry = entries[entries.length - 1];
      logPerformanceMetric({ metricType: "page_load", name: "lcp", value: lastEntry.startTime, url: window.location.href });
    });
    lcpObserver.observe({ entryTypes: ["largest-contentful-paint"] });

    // FID - First Input Delay
    const fidObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const fidEntry = entry as PerformanceEventTiming;
        logPerformanceMetric({ metricType: "page_load", name: "fid", value: fidEntry.processingStart - fidEntry.startTime, url: window.location.href });
      }
    });
    fidObserver.observe({ entryTypes: ["first-input"] });

    // CLS - Cumulative Layout Shift
    let clsValue = 0;
    const clsObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const clsEntry = entry as any;
        if (!clsEntry.hadRecentInput) {
          clsValue += clsEntry.value;
        }
      }
    });
    clsObserver.observe({ entryTypes: ["layout-shift"] });

    // Log CLS on page unload
    const handleUnload = () => {
      if (clsValue > 0) {
        logPerformanceMetric({ metricType: "page_load", name: "cls", value: clsValue, url: window.location.href });
      }
    };
    window.addEventListener("beforeunload", handleUnload);

    return () => {
      lcpObserver.disconnect();
      fidObserver.disconnect();
      clsObserver.disconnect();
      window.removeEventListener("beforeunload", handleUnload);
    };
  }, []);
}
