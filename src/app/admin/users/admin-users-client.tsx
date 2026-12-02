"use client";

import React, { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface AdminUser {
  user_id: string;
  full_name: string;
  email: string;
  admin_role: string;
  role_name: string;
  created_at: string;
}

const ROLE_COLORS: Record<string, string> = {
  super_admin: 'bg-purple-100 text-purple-700',
  admin: 'bg-blue-100 text-blue-700',
  staff: 'bg-green-100 text-green-700',
};

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin' },
  { value: 'staff', label: 'Staff' },
];

export function AdminUsersClient() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState<string>('');
  const [saving, setSaving] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in to manage administrator roles.");
      const { data, error } = await supabase.rpc('list_admin_users', { p_actor_user_id: user.id });
      
      if (error) throw error;
      setUsers(data || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load admin users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleAssignRole = async (targetUserId: string, newRole: string) => {
    try {
      setSaving(targetUserId);
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in to manage administrator roles.");
      const { error } = await supabase.rpc('assign_admin_role', {
        p_actor_user_id: user.id,
        p_target_user_id: targetUserId,
        p_admin_role: newRole,
      });

      if (error) throw error;
      
      fetchUsers();
      setEditingId(null);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to assign role");
    } finally {
      setSaving(null);
    }
  };

  const handleRemoveRole = async (targetUserId: string) => {
    if (!confirm('Remove admin role from this user? They will revert to a regular customer.')) return;

    try {
      setSaving(targetUserId);
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Sign in to manage administrator roles.");
      const { error } = await supabase.rpc('remove_admin_role', {
        p_actor_user_id: user.id,
        p_target_user_id: targetUserId,
      });

      if (error) throw error;
      
      fetchUsers();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Failed to remove role");
    } finally {
      setSaving(null);
    }
  };

  const handleEditClick = (user: AdminUser) => {
    setEditingId(user.user_id);
    setEditRole(user.admin_role);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditRole('');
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
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Admin Users</h1>
        <p className="text-gray-600 mt-1">Manage admin roles and permissions</p>
      </div>

      {users.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
          <p className="text-gray-500">No admin users found.</p>
          <p className="text-sm text-gray-400 mt-1">Super admins can assign admin roles from the database.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Since</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {users.map((user) => (
                <tr key={user.user_id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-gray-900">{user.full_name || 'Unnamed'}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-500">{user.email}</div>
                  </td>
                  <td className="px-6 py-4">
                    {editingId === user.user_id ? (
                      <select
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value)}
                        className="text-sm border border-gray-300 rounded px-2 py-1"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    ) : (
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${ROLE_COLORS[user.admin_role] || 'bg-gray-100 text-gray-700'}`}>
                        {user.role_name}
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-500">
                      {new Date(user.created_at).toLocaleDateString('en-NP', { dateStyle: 'medium', timeZone: 'Asia/Kathmandu' })}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    {editingId === user.user_id ? (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleAssignRole(user.user_id, editRole)}
                          disabled={saving === user.user_id}
                          className="text-sm text-orange-600 hover:text-orange-700 font-medium"
                        >
                          {saving === user.user_id ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          onClick={handleCancelEdit}
                          className="text-sm text-gray-500 hover:text-gray-700"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-3">
                        {user.admin_role !== 'super_admin' && (
                          <button
                            onClick={() => handleEditClick(user)}
                            className="text-sm text-orange-600 hover:text-orange-700 font-medium"
                          >
                            Edit
                          </button>
                        )}
                        {user.admin_role !== 'super_admin' && (
                          <button
                            onClick={() => handleRemoveRole(user.user_id)}
                            disabled={saving === user.user_id}
                            className="text-sm text-red-600 hover:text-red-700 font-medium"
                          >
                            {saving === user.user_id ? 'Removing...' : 'Remove'}
                          </button>
                        )}
                        {user.admin_role === 'super_admin' && (
                          <span className="text-sm text-gray-400">Protected</span>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6">
        <h3 className="font-semibold text-yellow-800 mb-2">⚠️ Important Notes</h3>
        <ul className="text-sm text-yellow-700 space-y-1 list-disc list-inside">
          <li>Only <strong>super_admin</strong> can assign or remove admin roles</li>
          <li>Cannot assign <strong>super_admin</strong> role to other users (security)</li>
          <li>Cannot remove <strong>super_admin</strong> role from users</li>
          <li>Role changes take effect immediately</li>
          <li>Admin permissions are checked in real-time via database functions</li>
        </ul>
      </div>
    </div>
  );
}
