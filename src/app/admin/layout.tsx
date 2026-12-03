import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "@/components/customer/sign-out-button";
import { CommandPalette } from "@/components/admin/command-palette";
import { RealtimeIndicator, RealtimeNotifications } from "@/components/admin/realtime-indicator";
import { AdminNavigation } from "@/components/admin/admin-navigation";
import { Toaster } from "react-hot-toast";
import { ThemeProvider } from "@/components/admin/theme-provider";
import { ThemeToggleCompact } from "@/components/admin/theme-toggle";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=%2Fadmin");

  // Check admin permission using the new admin role system (staff, admin, or super_admin)
  const { data: isStaff, error } = await supabase.rpc('is_staff_user', {
    p_user_id: user.id,
  });

  if (error || !isStaff) {
    redirect("/account?error=admin_required");
  }

  // Get profile for display
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, admin_role")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <ThemeProvider>
      <div className="admin-layout min-h-screen bg-gray-50 dark:bg-gray-900">
        {/* Toaster for notifications */}
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: { background: "#363636", color: "#fff" },
            success: { iconTheme: { primary: "#10b981", secondary: "#fff" } },
            error: { iconTheme: { primary: "#ef4444", secondary: "#fff" } },
          }}
        />

        {/* Command Palette */}
        <CommandPalette />

        {/* Realtime Notifications */}
        <RealtimeNotifications />

        {/* Sidebar */}
        <aside className="admin-sidebar fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 hidden lg:block">
          <div className="flex h-16 items-center justify-between px-4 border-b border-gray-200 dark:border-gray-700">
            <Link href="/admin" className="flex items-center gap-2">
              <span className="text-xl font-bold text-gray-900 dark:text-white">H</span>
              <span className="font-semibold text-gray-700 dark:text-gray-200">hardware<span className="text-orange-600">pasal</span></span>
            </Link>
          </div>
          <AdminNavigation />
          <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-gray-200 dark:border-gray-700">
            <SignOutButton />
          </div>
        </aside>

        <details className="admin-mobile-menu">
          <summary aria-label="Open admin navigation">Menu</summary>
          <AdminNavigation mobile />
        </details>

        {/* Main content */}
        <main className="admin-main lg:ml-64 min-h-screen">
          {/* Top bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-6 lg:px-8">
            <div className="flex items-center gap-4">
              <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Admin</h1>
              <RealtimeIndicator />
            </div>
            <div className="flex items-center gap-4">
              <Link
                href="/"
                className="hidden sm:block text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
              >
                View marketplace
              </Link>
              <ThemeToggleCompact />
              <div className="flex items-center gap-3 px-3 py-1.5 rounded-full bg-gray-50 dark:bg-gray-800">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {profile?.full_name || "Admin"}
                  {profile?.admin_role && (
                    <span className="ml-2 px-2 py-0.5 text-xs font-medium bg-orange-100 text-orange-700 rounded capitalize">
                      {profile.admin_role.replace('_', ' ')}
                    </span>
                  )}
                </span>
                <SignOutButton />
              </div>
            </div>
          </header>

          {/* Page content */}
          <div className="p-6 lg:p-8">{children}</div>
        </main>
      </div>
    </ThemeProvider>
  );
}
