'use client';

import * as React from 'react';
import {
  ShieldAlert,
  UserPlus,
  Trash2,
  CheckCircle2,
  Clock,
  ShieldCheck,
  X,
  GraduationCap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type { AdminUserRow, InstructorRow } from '@/lib/supabase/types';

export default function AdminTeamAccessPage() {
  const [users, setUsers] = React.useState<AdminUserRow[]>([]);
  const [instructors, setInstructors] = React.useState<InstructorRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [forbiddenMsg, setForbiddenMsg] = React.useState<string | null>(null);
  const [statusBanner, setStatusBanner] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [showInviteModal, setShowInviteModal] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Form state
  const [staffType, setStaffType] = React.useState<'manager' | 'instructor'>('manager');
  const [email, setEmail] = React.useState('');
  const [fullName, setFullName] = React.useState('');
  const [specialization, setSpecialization] = React.useState('');

  const fetchStaff = React.useCallback(async () => {
    try {
      const res = await fetch('/api/admin/users');
      const data = await res.json();
      if (res.status === 403 || res.status === 401) {
        setForbiddenMsg(data.message || 'Only the Owner may access staff invitations.');
        return;
      }
      if (data.success) {
        setUsers(data.users || []);
        setInstructors(data.instructors || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !fullName.trim()) return;

    setIsSubmitting(true);
    setStatusBanner(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffType,
          email,
          full_name: fullName,
          specialization: staffType === 'instructor' ? specialization : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEmail('');
        setFullName('');
        setSpecialization('');
        setShowInviteModal(false);
        setStatusBanner({ text: data.message || 'Staff invitation saved.', type: 'success' });
        fetchStaff();
      } else {
        setStatusBanner({ text: data.message || 'Failed to invite staff member.', type: 'error' });
      }
    } catch (err: unknown) {
      setStatusBanner({ text: err instanceof Error ? err.message : 'Error', type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (
    id: string,
    currentActive: boolean,
    type: 'manager' | 'instructor'
  ) => {
    const res = await fetch(`/api/admin/users/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ staffType: type, is_active: !currentActive }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      if (type === 'manager') {
        setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, is_active: !currentActive } : u)));
      } else {
        setInstructors((prev) =>
          prev.map((i) => (i.id === id ? { ...i, is_active: !currentActive } : i))
        );
      }
    } else {
      setStatusBanner({ text: data.message || 'Update failed.', type: 'error' });
    }
  };

  const handleDelete = async (id: string, userEmail: string, type: 'manager' | 'instructor') => {
    if (!confirm(`Revoke ${type} access for ${userEmail}?`)) return;
    const res = await fetch(`/api/admin/users/${id}?type=${type}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok && data.success) {
      if (type === 'manager') {
        setUsers((prev) => prev.filter((u) => u.id !== id));
      } else {
        setInstructors((prev) => prev.filter((i) => i.id !== id));
      }
      setStatusBanner({ text: `Access revoked for ${userEmail}.`, type: 'success' });
    } else {
      setStatusBanner({ text: data.message || 'Delete failed.', type: 'error' });
    }
  };

  if (forbiddenMsg) {
    return (
      <div className="ds-alert-error p-6 rounded-2xl">
        <h2 className="font-bold text-base">Owner Authorization Required</h2>
        <p className="text-sm mt-1">{forbiddenMsg}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-theme-link">
            Owner-Controlled RBAC
          </span>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
            Staff Invitations &amp; Access Control
          </h1>
          <p className="text-sm text-theme-muted mt-1">
            Only the verified Owner may invite authorized Managers and Instructors. Public sign-ups default strictly to Learner.
          </p>
        </div>

        <Button
          onClick={() => setShowInviteModal(true)}
          variant="primary"
          size="md"
          className="gap-1.5 shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          <span>Invite Manager / Instructor</span>
        </Button>
      </div>

      {statusBanner && (
        <div className={statusBanner.type === 'success' ? 'ds-alert-success' : 'ds-alert-error'}>
          {statusBanner.text}
        </div>
      )}

      {/* Owner & Managers Table */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-theme-link" />
          <h2 className="text-base font-bold font-heading text-theme-heading">
            Owner &amp; Invited Managers ({users.length})
          </h2>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-theme-bg border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Verification Link</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-divider">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-theme-muted">
                      Loading staff records...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-theme-muted">
                      No management records found.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isRootOwner = u.role === 'owner';
                    return (
                      <tr key={u.id} className="hover:bg-theme-bg/50 transition-colors">
                        <td className="py-3.5 px-4">
                          <span className="font-bold text-theme-heading block">{u.full_name}</span>
                          <span className="text-[11px] font-mono text-theme-muted">{u.email}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                              isRootOwner
                                ? 'bg-theme-link/15 text-theme-link'
                                : 'bg-theme-bg border border-theme-border text-theme-heading'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-[11px] text-theme-muted">
                          {u.auth_user_id || isRootOwner ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Linked Auth User
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                              <Clock className="h-3.5 w-3.5" /> Pending Signup &amp; Email Confirm
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          {isRootOwner ? (
                            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              Protected Active
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleActive(u.id, u.is_active, 'manager')}
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                u.is_active
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                  : 'bg-theme-bg text-theme-muted border-theme-border'
                              }`}
                            >
                              {u.is_active ? 'Active' : 'Inactive'}
                            </button>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {!isRootOwner && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(u.id, u.email, 'manager')}
                              className="h-7 w-7 p-0 text-theme-error"
                              title="Revoke manager access"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Invited Instructors Table */}
      <div className="space-y-3 pt-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-theme-link" />
            <h2 className="text-base font-bold font-heading text-theme-heading">
              Authorized Instructors ({instructors.length})
            </h2>
          </div>
          <Button href="/admin/enrollments" variant="outline" size="sm">
            Assign Programs
          </Button>
        </div>

        <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-theme-bg border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Instructor</th>
                  <th className="py-3 px-4">Specialization</th>
                  <th className="py-3 px-4">Account Link</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-divider">
                {instructors.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-theme-muted">
                      No instructors invited yet. Invite an instructor above, then assign them to programs.
                    </td>
                  </tr>
                ) : (
                  instructors.map((inst) => (
                    <tr key={inst.id} className="hover:bg-theme-bg/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-theme-heading block">{inst.full_name}</span>
                        <span className="text-[11px] font-mono text-theme-muted">{inst.email}</span>
                      </td>
                      <td className="py-3.5 px-4 text-theme-body">
                        {inst.specialization || <span className="text-theme-muted">—</span>}
                      </td>
                      <td className="py-3.5 px-4 text-[11px]">
                        {inst.user_id ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Linked Verified User
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                            <Clock className="h-3.5 w-3.5" /> Pending User Verification
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(inst.id, inst.is_active, 'instructor')}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            inst.is_active
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              : 'bg-theme-bg text-theme-muted border-theme-border'
                          }`}
                        >
                          {inst.is_active ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(inst.id, inst.email, 'instructor')}
                          className="h-7 w-7 p-0 text-theme-error"
                          title="Revoke instructor access"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-[#07152B]/75 flex items-center justify-center p-4">
          <div className="bg-theme-surface border border-theme-border rounded-2xl w-full max-w-md p-6 space-y-4 shadow-md">
            <div className="flex items-center justify-between pb-2 border-b border-theme-border">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-theme-link" />
                <h3 className="text-base font-bold font-heading text-theme-heading">
                  Invite Manager or Instructor
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="text-theme-muted hover:text-theme-heading"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label className="ds-label">Role Type *</label>
                <Select
                  value={staffType}
                  onChange={(e) => setStaffType(e.target.value as 'manager' | 'instructor')}
                >
                  <option value="manager">Manager (Programs, Instructors &amp; Enrollments)</option>
                  <option value="instructor">Instructor (Assigned Programs Workspace Only)</option>
                </Select>
              </div>

              <div>
                <label className="ds-label">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Ankit Sharma"
                  className="ds-input"
                />
              </div>

              <div>
                <label className="ds-label">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@hydrosync.in"
                  className="ds-input"
                />
              </div>

              {staffType === 'instructor' && (
                <div>
                  <label className="ds-label">Technical Specialization (Optional)</label>
                  <input
                    type="text"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="e.g. Embedded Linux, STM32 & FreeRTOS"
                    className="ds-input"
                  />
                </div>
              )}

              <p className="text-xs text-theme-muted leading-relaxed">
                Invited staff must complete Supabase email confirmation before gaining access.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-theme-border">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowInviteModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Authorizing...' : 'Save Authorization'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
