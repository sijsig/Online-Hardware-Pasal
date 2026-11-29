"use client";

import React, { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface ErrorStat {
  error_type: string;
  severity: string;
  count: number;
  unique_errors: number;
  latest_occurrence: string;
}

interface PerformanceStat {
  metric_type: string;
  name: string;
  avg_value: number;
  p50_value: number;
  p95_value: number;
  p99_value: number;
  count: number;
  min_value: number;
  max_value: number;
}

export function MonitoringDashboard() {
  const [errorStats, setErrorStats] = useState<ErrorStat[]>([]);
  const [perfStats, setPerfStats] = useState<PerformanceStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState(24); // hours
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const supabase = createClient();
      
      const [errorsResult, perfResult] = await Promise.all([
        supabase.rpc('get_error_stats', { p_hours: timeRange }),
        supabase.rpc('get_performance_stats', { p_hours: timeRange }),
      ]);

      if (errorsResult.error) throw errorsResult.error;
      if (perfResult.error) throw perfResult.error;

      setErrorStats(errorsResult.data || []);
      setPerfStats(perfResult.data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load monitoring data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, [timeRange]);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "critical": return "bg-red-100 text-red-700";
      case "error": return "bg-orange-100 text-orange-700";
      case "warning": return "bg-yellow-100 text-yellow-700";
      case "info": return "bg-blue-100 text-blue-700";
      default: return "bg-gray-100 text-gray-700";
    }
  };

  const formatDuration = (ms: number) => {
    if (ms < 1000) return `${ms.toFixed(0)}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6">
        <p className="text-red-700">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Monitoring Dashboard</h2>
          <p className="text-gray-600 mt-1">Error tracking & performance metrics</p>
        </div>
        <div className="flex items-center gap-4">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(Number(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm"
          >
            <option value={1}>Last 1 hour</option>
            <option value={6}>Last 6 hours</option>
            <option value={24}>Last 24 hours</option>
            <option value={168}>Last 7 days</option>
          </select>
        </div>
      </div>

      {/* Error Statistics */}
      <section className="bg-white rounded-xl border border-gray-200">
        <div className="border-b border-gray-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">Error Statistics</h3>
        </div>
        <div className="p-6">
          {errorStats.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <span className="text-3xl">✅</span>
              <p className="mt-2">No errors in the selected time range!</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-gray-500 border-b border-gray-200">
                    <th className="pb-3 font-medium">Type</th>
                    <th className="pb-3 font-medium">Severity</th>
                    <th className="pb-3 font-medium text-right">Total</th>
                    <th className="pb-3 font-medium text-right">Unique</th>
                    <th className="pb-3 font-medium">Latest</th>
                  </tr>
                </thead>
                <tbody>
                  {errorStats.map((stat, i) => (
                    <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 font-medium capitalize">{stat.error_type.replace('_', ' ')}</td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 text-xs font-medium rounded ${getSeverityColor(stat.severity)}`}>
                          {stat.severity}
                        </span>
                      </td>
                      <td className="py-3 text-right font-mono">{stat.count.toLocaleString()}</td>
                      <td className="py-3 text-right font-mono">{stat.unique_errors.toLocaleString()}</td>
                      <td className="py-3 text-sm text-gray-500">
                        {new Date(stat.latest_occurrence).toLocaleString('en-NP', { 
                          dateStyle: 'short', 
                          timeStyle: 'short', 
                          timeZone: 'Asia/Kathmandu' 
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Performance Statistics */}
      <section className="bg-white rounded-xl border border-gray-200">
        <div className="border-b border-gray-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-gray-900">Performance Metrics</h3>
        </div>
        <div className="p-6">
          {perfStats.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No performance data available</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-gray-500 border-b border-gray-200">
                    <th className="pb-3 font-medium">Metric</th>
                    <th className="pb-3 font-medium">Type</th>
                    <th className="pb-3 font-medium text-right">Avg</th>
                    <th className="pb-3 font-medium text-right">P50</th>
                    <th className="pb-3 font-medium text-right">P95</th>
                    <th className="pb-3 font-medium text-right">P99</th>
                    <th className="pb-3 font-medium text-right">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {perfStats.map((stat, i) => (
                    <tr key={i} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 font-medium">{stat.name}</td>
                      <td className="py-3 text-sm text-gray-500 capitalize">{stat.metric_type.replace('_', ' ')}</td>
                      <td className="py-3 text-right font-mono">{formatDuration(stat.avg_value)}</td>
                      <td className="py-3 text-right font-mono">{formatDuration(stat.p50_value)}</td>
                      <td className="py-3 text-right font-mono">{formatDuration(stat.p95_value)}</td>
                      <td className="py-3 text-right font-mono">{formatDuration(stat.p99_value)}</td>
                      <td className="py-3 text-right font-mono">{stat.count.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
