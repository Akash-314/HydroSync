'use client';

import * as React from 'react';
import {
  Users,
  ShieldCheck,
  GraduationCap,
  UserCheck,
  Search,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  X,
  Crown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

type ManagedPermission = 'owner' | 'admin' | 'internship_instructor' | 'learner';

interface RegisteredUserRow {
  id: string;
  email: string;
  full_name: string;
  permission: ManagedPermission;
  raw_profile_role: string;
  admin_record_id: string | null;
  instructor_record_id: string | null;
  specialization: string | null;
  assigned_internship_ids: string[];
  created_at: string;
}

interface InternshipProgramSummary {
  id: string;
  title: string;
  slug: string;
  domain: string | null;
  status: string;
}

export default function AdminUsersPage() {
  const [users, setUsers] = React.useState<RegisteredUserRow[]>([]);
  const [internshipPrograms, setInternshipPrograms] = React.useState<InternshipProgramSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [forbiddenMsg, setForbiddenMsg] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [search, setSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState<'ALL' | 'admin' | 'internship_instructor' | 'learner'>('ALL');
  const [savingEmail, setSavingEmail] = React.useState<string | null>(null);

  // Modal state for assigning Internship Instructor (specialization + internship programs) or new Email
  const [modalMode, setModalMode] = React.useState<'assign_by_email' | 'configure_instructor' | null>(null);
  const [modalEmail, setModalEmail] = React.useState('');
  const [modalName, setModalName] = React.useState('');
  const [modalPermission, setModalPermission] = React.useState<'admin' | 'internship_instructor'>('internship_instructor');
  const [modalSpecialization, setModalSpecialization] = React.useState('Internship Instructor');
  const [modalProgramIds, setModalProgramIds] = React.useState<string[]>([]);

  const loadUsers = React.useCallback(async () => {
    try {
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      const data = await res.json();
      if (res.status === 401 || res.status === 403) {
        setForbiddenMsg(data.message || 'Forbidden: only administrators can manage user permissions.');
        return;
      }
      if (data.success) {
        setUsers(data.registeredUsers || []);
        setInternshipPrograms(data.internshipPrograms || []);
      } else {
        setBanner({ text: data.message || 'Could not load registered users.', type: 'error' });
      }
    } catch {
      setBanner({ text: 'Network error while loading users.', type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const applyPermission = async (payload: {
    email: string;
    full_name?: string;
    permission: 'admin' | 'internship_instructor' | 'learner';
    specialization?: string;
    internshipProgramIds?: string[];
  }) => {
    setSavingEmail(payload.email);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setBanner({ text: data.message || 'User permission updated.', type: 'success' });
        setModalMode(null);
        await loadUsers();
      } else {
        setBanner({ text: data.message || 'Could not update permission.', type: 'error' });
      }
    } catch (err: unknown) {
      setBanner({ text: err instanceof Error ? err.message : 'Request failed.', type: 'error' });
    } finally {
      setSavingEmail(null);
    }
  };

  const openInstructorModal = (u: RegisteredUserRow) => {
    setModalMode('configure_instructor');
    setModalEmail(u.email);
    setModalName(u.full_name);
    setModalPermission('internship_instructor');
    setModalSpecialization(u.specialization || 'Internship Instructor');
    setModalProgramIds(u.assigned_internship_ids || []);
  };

  const openAssignByEmailModal = () => {
    setModalMode('assign_by_email');
    setModalEmail('');
    setModalName('');
    setModalPermission('admin');
    setModalSpecialization('Internship Instructor');
    setModalProgramIds([]);
  };

  const toggleProgramSelection = (id: string) => {
    setModalProgramIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const filteredUsers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const roleOk =
        roleFilter === 'ALL'
          ? true
          : roleFilter === 'admin'
            ? u.permission === 'admin' || u.permission === 'owner'
            : u.permission === roleFilter;
      const searchOk =
        !q ||
        u.email.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q);
      return roleOk && searchOk;
    });
  }, [users, search, roleFilter]);

  const counts = React.useMemo(() => {
    return {
      total: users.length,
      admins: users.filter((u) => u.permission === 'owner' || u.permission === 'admin').length,
      instructors: users.filter((u) => u.permission === 'internship_instructor').length,
      learners: users.filter((u) => u.permission === 'learner').length,
    };
  }, [users]);

  if (forbiddenMsg) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-red-500">
        <h2 className="font-bold text-base">Administrator Authorization Required</h2>
        <p className="text-sm mt-1">{forbiddenMsg}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-theme-link">
            Access Control &amp; User Directory
          </span>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
            Users &amp; Permissions
          </h1>
          <p className="text-sm text-theme-muted mt-1">
            Admin-only user directory. Grant or revoke <strong>Admin</strong> or{' '}
            <strong>Internship Instructor</strong> permissions for registered accounts.
          </p>
        </div>

        <Button onClick={openAssignByEmailModal} className="gap-2 shrink-0">
          <UserPlus className="h-4 w-4" />
          <span>Assign by Email</span>
        </Button>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2.5 ${
            banner.type === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'border-red-500/30 bg-red-500/10 text-red-500'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-theme-border bg-theme-surface p-4">
          <div className="flex items-center justify-between text-theme-link">
            <Users className="h-4 w-4" />
            <span className="text-[11px] font-mono uppercase text-theme-muted">Total</span>
          </div>
          <p className="text-2xl font-bold font-heading text-theme-heading mt-2">{counts.total}</p>
          <p className="text-xs text-theme-muted">Registered Users</p>
        </div>

        <div className="rounded-xl border border-theme-border bg-theme-surface p-4">
          <div className="flex items-center justify-between text-theme-link">
            <ShieldCheck className="h-4 w-4" />
            <span className="text-[11px] font-mono uppercase text-theme-muted">Elevated</span>
          </div>
          <p className="text-2xl font-bold font-heading text-theme-heading mt-2">{counts.admins}</p>
          <p className="text-xs text-theme-muted">Admins &amp; Owner</p>
        </div>

        <div className="rounded-xl border border-theme-border bg-theme-surface p-4">
          <div className="flex items-center justify-between text-emerald-500">
            <GraduationCap className="h-4 w-4" />
            <span className="text-[11px] font-mono uppercase text-theme-muted">Teaching</span>
          </div>
          <p className="text-2xl font-bold font-heading text-theme-heading mt-2">
            {counts.instructors}
          </p>
          <p className="text-xs text-theme-muted">Internship Instructors</p>
        </div>

        <div className="rounded-xl border border-theme-border bg-theme-surface p-4">
          <div className="flex items-center justify-between text-theme-muted">
            <UserCheck className="h-4 w-4" />
            <span className="text-[11px] font-mono uppercase text-theme-muted">Default</span>
          </div>
          <p className="text-2xl font-bold font-heading text-theme-heading mt-2">{counts.learners}</p>
          <p className="text-xs text-theme-muted">Learners</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: 'ALL', label: `All (${counts.total})` },
              { key: 'admin', label: `Admins (${counts.admins})` },
              { key: 'internship_instructor', label: `Internship Instructors (${counts.instructors})` },
              { key: 'learner', label: `Learners (${counts.learners})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setRoleFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                roleFilter === tab.key
                  ? 'bg-brand-primary text-white border-brand-primary'
                  : 'bg-theme-surface border-theme-border text-theme-muted hover:text-theme-heading'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-theme-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="ds-input pl-9 h-9 text-xs"
          />
        </div>
      </div>

      {/* Users List */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-theme-muted">Loading registered users...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-8 text-center text-sm text-theme-muted">
            No matching users found.
          </div>
        ) : (
          <div className="divide-y divide-theme-divider">
            {filteredUsers.map((u) => {
              const isBusy = savingEmail === u.email;
              const isPrimaryOwner = u.permission === 'owner';

              return (
                <div
                  key={u.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-theme-bg/50 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-sm text-theme-heading truncate">{u.full_name}</p>

                      {u.permission === 'owner' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30">
                          <Crown className="h-3 w-3" /> Owner
                        </span>
                      )}
                      {u.permission === 'admin' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-theme-link/15 text-theme-link border border-theme-link/30">
                          <ShieldCheck className="h-3 w-3" /> Admin
                        </span>
                      )}
                      {u.permission === 'internship_instructor' && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                          <GraduationCap className="h-3 w-3" /> Internship Instructor
                        </span>
                      )}
                      {u.permission === 'learner' && (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-theme-bg text-theme-muted border border-theme-border">
                          Learner
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-theme-muted font-mono truncate">{u.email}</p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-theme-muted">
                      <span>Joined {new Date(u.created_at).toLocaleDateString('en-IN')}</span>
                      {u.permission === 'internship_instructor' && u.assigned_internship_ids.length > 0 && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          · {u.assigned_internship_ids.length} internship program(s) assigned
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Permission Buttons */}
                  {isPrimaryOwner ? (
                    <span className="text-xs text-theme-muted italic shrink-0">
                      Protected Primary Owner
                    </span>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant={u.permission === 'admin' ? 'primary' : 'outline'}
                        disabled={isBusy || u.permission === 'admin'}
                        onClick={() =>
                          applyPermission({
                            email: u.email,
                            full_name: u.full_name,
                            permission: 'admin',
                          })
                        }
                        className="text-xs gap-1.5"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>{u.permission === 'admin' ? 'Admin Active' : 'Grant Admin'}</span>
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant={u.permission === 'internship_instructor' ? 'primary' : 'outline'}
                        disabled={isBusy}
                        onClick={() => openInstructorModal(u)}
                        className="text-xs gap-1.5"
                      >
                        <GraduationCap className="h-3.5 w-3.5" />
                        <span>
                          {u.permission === 'internship_instructor'
                            ? 'Edit Instructor'
                            : 'Internship Instructor'}
                        </span>
                      </Button>

                      {u.permission !== 'learner' && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => {
                            if (confirm(`Reset ${u.email} back to ordinary Learner permissions?`)) {
                              applyPermission({
                                email: u.email,
                                full_name: u.full_name,
                                permission: 'learner',
                              });
                            }
                          }}
                          className="text-xs text-red-500 border-red-500/30 hover:bg-red-500/10"
                        >
                          Revoke to Learner
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: Configure Internship Instructor or Assign by Email */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#07152B]/75">
          <div className="w-full max-w-lg rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-theme-divider pb-3">
              <h2 className="text-lg font-bold font-heading text-theme-heading">
                {modalMode === 'assign_by_email'
                  ? 'Assign User Permission by Email'
                  : 'Configure Internship Instructor'}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="text-theme-muted hover:text-theme-heading cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyPermission({
                  email: modalEmail,
                  full_name: modalName,
                  permission: modalPermission,
                  specialization: modalPermission === 'internship_instructor' ? modalSpecialization : undefined,
                  internshipProgramIds:
                    modalPermission === 'internship_instructor' ? modalProgramIds : undefined,
                });
              }}
              className="space-y-4"
            >
              <div>
                <label className="ds-label">Email Address</label>
                <input
                  type="email"
                  required
                  disabled={modalMode === 'configure_instructor'}
                  value={modalEmail}
                  onChange={(e) => setModalEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="ds-input"
                />
              </div>

              <div>
                <label className="ds-label">Full Name</label>
                <input
                  type="text"
                  required
                  value={modalName}
                  onChange={(e) => setModalName(e.target.value)}
                  placeholder="Full name"
                  className="ds-input"
                />
              </div>

              {modalMode === 'assign_by_email' && (
                <div>
                  <label className="ds-label">Permission Level</label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setModalPermission('admin')}
                      className={`p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                        modalPermission === 'admin'
                          ? 'border-brand-primary bg-brand-primary/10 text-theme-heading font-semibold'
                          : 'border-theme-border bg-theme-bg text-theme-muted'
                      }`}
                    >
                      <ShieldCheck className="h-4 w-4 text-theme-link mb-1" />
                      Admin Access
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalPermission('internship_instructor')}
                      className={`p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                        modalPermission === 'internship_instructor'
                          ? 'border-brand-primary bg-brand-primary/10 text-theme-heading font-semibold'
                          : 'border-theme-border bg-theme-bg text-theme-muted'
                      }`}
                    >
                      <GraduationCap className="h-4 w-4 text-emerald-500 mb-1" />
                      Internship Instructor
                    </button>
                  </div>
                </div>
              )}

              {modalPermission === 'internship_instructor' && (
                <>
                  <div>
                    <label className="ds-label">Instructor Title / Domain Specialization</label>
                    <input
                      type="text"
                      value={modalSpecialization}
                      onChange={(e) => setModalSpecialization(e.target.value)}
                      placeholder="e.g. Embedded Systems Internship Instructor"
                      className="ds-input"
                    />
                  </div>

                  {internshipPrograms.length > 0 && (
                    <div className="space-y-2">
                      <label className="ds-label mb-0">
                        Assign Internship Programs (Optional)
                      </label>
                      <div className="max-h-44 overflow-y-auto rounded-xl border border-theme-border bg-theme-bg p-2.5 space-y-1.5">
                        {internshipPrograms.map((prog) => {
                          const checked = modalProgramIds.includes(prog.id);
                          return (
                            <label
                              key={prog.id}
                              className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-theme-surface cursor-pointer text-xs"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleProgramSelection(prog.id)}
                                className="rounded border-theme-border"
                              />
                              <span className="font-medium text-theme-heading flex-1">{prog.title}</span>
                              {prog.domain && (
                                <span className="text-[10px] font-mono text-theme-muted">{prog.domain}</span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setModalMode(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={Boolean(savingEmail)}>
                  {savingEmail ? 'Saving...' : 'Save Permission'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
