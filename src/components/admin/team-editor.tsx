'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Trash2, Eye, EyeOff, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  EditorTopBar,
  StatusAlert,
  CollapsibleGroup,
  FieldLabel,
  StringListInput,
  MediaUploadField,
} from '@/components/admin/cms-ui';
import { sanitizeTeamVisibility } from '@/lib/cms/validators';
import type { ContentStatus, TeamFieldVisibility, TeamMemberRow } from '@/lib/supabase/types';

function VisibilityToggle({
  checked,
  onChange,
  label = 'Public',
  privateByDefault = false,
}: {
  checked: boolean;
  onChange: (val: boolean) => void;
  label?: string;
  privateByDefault?: boolean;
}) {
  return (
    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-3.5 w-3.5 rounded accent-brand-primary"
      />
      <span
        className={
          checked
            ? 'inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400'
            : 'inline-flex items-center gap-1 text-theme-muted'
        }
      >
        {checked ? <Eye className="h-3 w-3" /> : privateByDefault ? <Lock className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
        <span>{checked ? label : privateByDefault ? 'Private (Admin Only)' : 'Hidden'}</span>
      </span>
    </label>
  );
}

export function TeamEditor({
  initialMember,
  isNew = false,
}: {
  initialMember?: Partial<TeamMemberRow> | null;
  isNew?: boolean;
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [message, setMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const initialStatus: ContentStatus =
    initialMember?.status || (initialMember?.is_active ? 'published' : 'draft');

  // Essential identity
  const [fullName, setFullName] = React.useState(initialMember?.full_name || '');
  const [status, setStatus] = React.useState<ContentStatus>(initialStatus);

  // Profile details
  const [role, setRole] = React.useState(initialMember?.role || '');
  const [department, setDepartment] = React.useState(initialMember?.department || '');
  const [email, setEmail] = React.useState(initialMember?.email || '');
  const [phone, setPhone] = React.useState(initialMember?.phone || '');
  const [joiningDate, setJoiningDate] = React.useState(initialMember?.joining_date || '');
  const [address, setAddress] = React.useState(initialMember?.address || '');
  const [bio, setBio] = React.useState(initialMember?.bio || '');
  const [avatarUrl, setAvatarUrl] = React.useState(initialMember?.avatar_url || '');
  const [linkedinUrl, setLinkedinUrl] = React.useState(initialMember?.linkedin_url || '');
  const [skills, setSkills] = React.useState<string[]>(
    Array.isArray(initialMember?.skills) ? initialMember.skills : []
  );
  const [displayOrder, setDisplayOrder] = React.useState(initialMember?.display_order ?? 0);

  // Per-field public visibility toggles (Personal PII private by default)
  const [visibility, setVisibility] = React.useState<Required<TeamFieldVisibility>>(() =>
    sanitizeTeamVisibility(initialMember?.field_visibility)
  );

  const setVisFlag = (key: keyof TeamFieldVisibility, val: boolean) => {
    setVisibility((prev) => ({ ...prev, [key]: val }));
  };

  const persistMember = async (targetStatus: ContentStatus) => {
    setLoading(true);
    setMessage(null);

    if (!fullName.trim()) {
      setMessage({ text: 'Team member full name is required.', type: 'error' });
      setLoading(false);
      return;
    }

    const payload = {
      full_name: fullName.trim(),
      role: role.trim() || null,
      department: department.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      joining_date: joiningDate.trim() || null,
      address: address.trim() || null,
      bio: bio.trim() || null,
      avatar_url: avatarUrl.trim() || null,
      linkedin_url: linkedinUrl.trim() || null,
      skills,
      field_visibility: visibility,
      display_order: Number(displayOrder) || 0,
      status: targetStatus,
      is_active: targetStatus === 'published',
    };

    try {
      const url = isNew ? '/api/admin/team' : `/api/admin/team/${initialMember?.id}`;
      const method = isNew ? 'POST' : 'PUT';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save team member');
      }

      setStatus(targetStatus);
      setMessage({
        text:
          targetStatus === 'published'
            ? 'Team profile published with approved field visibility.'
            : targetStatus === 'archived'
              ? 'Profile archived.'
              : 'Draft saved.',
        type: 'success',
      });

      if (isNew && data.member?.id) {
        router.push(`/admin/team/${data.member.id}`);
      } else {
        router.refresh();
      }
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Save error', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!initialMember?.id || !confirm('Are you sure you want to permanently remove this team member?')) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/team/${initialMember.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      router.push('/admin/team');
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Delete error', type: 'error' });
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <EditorTopBar
        backHref="/admin/team"
        backLabel="Back to Team"
        title={isNew ? 'Add Team Member' : initialMember?.full_name || 'Edit Team Profile'}
        subtitle="Personal contact numbers and home addresses remain Private (Admin Only) unless explicitly approved below."
        status={status}
        loading={loading}
        previewOpen={previewOpen}
        onTogglePreview={() => setPreviewOpen(!previewOpen)}
        onSaveDraft={() => persistMember('draft')}
        onPublish={() => persistMember('published')}
        onArchive={isNew ? undefined : () => persistMember('archived')}
        extraActions={
          !isNew && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDelete}
              disabled={loading}
              className="gap-1.5 text-theme-error border-theme-error/25"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          )
        }
      />

      <StatusAlert message={message} />

      {previewOpen && (
        <div className="rounded-2xl border-2 border-theme-link/30 bg-theme-surface p-6 space-y-4">
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-theme-link">
            Sanitized Public Profile Preview (/team)
          </span>
          <div className="rounded-xl border border-theme-border bg-theme-bg p-6 max-w-md space-y-3">
            <div className="flex items-center gap-4">
              {visibility.show_avatar && avatarUrl && (
                <img src={avatarUrl} alt={fullName} className="w-16 h-16 rounded-full object-cover border border-theme-border" />
              )}
              <div>
                <h3 className="text-lg font-bold font-heading text-theme-heading">{fullName || 'Team Member'}</h3>
                {visibility.show_role && role && <p className="text-xs font-mono text-theme-link">{role}</p>}
                {visibility.show_department && department && <p className="text-xs text-theme-muted">{department}</p>}
              </div>
            </div>
            {visibility.show_bio && bio && <p className="text-sm text-theme-body">{bio}</p>}
            {visibility.show_joining_date && joiningDate && (
              <p className="text-xs font-mono text-theme-muted">Joined: {joiningDate}</p>
            )}
            {visibility.show_email && email && <p className="text-xs text-theme-link">{email}</p>}
            {visibility.show_phone && phone && <p className="text-xs text-theme-body">{phone}</p>}
            {visibility.show_address && address && <p className="text-xs text-theme-muted">{address}</p>}
            {visibility.show_skills && skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {skills.map((sk) => (
                  <span key={sk} className="px-2 py-0.5 rounded text-[11px] font-mono bg-theme-surface border border-theme-border">
                    {sk}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <CollapsibleGroup
            title="Profile Identity &amp; Public Visibility"
            description="Genuine member name, position, department, and approved headshot (`team-photos`)."
            defaultOpen
          >
            <div className="space-y-4">
              <div>
                <FieldLabel label="Full Name" required />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Genuine team member name"
                  className="ds-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[13px] font-semibold text-theme-heading">Position / Role</label>
                    <VisibilityToggle checked={visibility.show_role} onChange={(v) => setVisFlag('show_role', v)} />
                  </div>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Embedded Systems Engineer"
                    className="ds-input"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[13px] font-semibold text-theme-heading">Department</label>
                    <VisibilityToggle checked={visibility.show_department} onChange={(v) => setVisFlag('show_department', v)} />
                  </div>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Hardware R&D, Training"
                    className="ds-input"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-theme-heading">Photograph Visibility</span>
                  <VisibilityToggle checked={visibility.show_avatar} onChange={(v) => setVisFlag('show_avatar', v)} />
                </div>
                <MediaUploadField
                  label="Approved Profile Photograph (`team-photos`)"
                  value={avatarUrl}
                  onChange={setAvatarUrl}
                  bucket="team-photos"
                  folder="portraits"
                  accept="image/png,image/jpeg,image/webp"
                />
              </div>
            </div>
          </CollapsibleGroup>

          <CollapsibleGroup
            title="Contact Details, Joining Date &amp; Address (Private by Default)"
            description="Private by default for safety. Check 'Public' ONLY when explicitly approved for website display."
            defaultOpen
          >
            <div className="space-y-4">
              <div className="rounded-xl border border-theme-border bg-theme-bg p-3 text-xs text-theme-muted flex items-start gap-2">
                <Lock className="h-4 w-4 text-theme-link shrink-0 mt-0.5" />
                <span>
                  Personal contact numbers, Gmail addresses, and home addresses stay hidden from the public website and public API view unless explicitly toggled Public below.
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[13px] font-semibold text-theme-heading">Gmail / Work Email</label>
                    <VisibilityToggle
                      checked={visibility.show_email}
                      onChange={(v) => setVisFlag('show_email', v)}
                      privateByDefault
                    />
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="member@hydrosync.in"
                    className="ds-input"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[13px] font-semibold text-theme-heading">Contact Number</label>
                    <VisibilityToggle
                      checked={visibility.show_phone}
                      onChange={(v) => setVisFlag('show_phone', v)}
                      privateByDefault
                    />
                  </div>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="ds-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[13px] font-semibold text-theme-heading">Joining Date</label>
                    <VisibilityToggle
                      checked={visibility.show_joining_date}
                      onChange={(v) => setVisFlag('show_joining_date', v)}
                      privateByDefault
                    />
                  </div>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="ds-input"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[13px] font-semibold text-theme-heading">Address</label>
                  <VisibilityToggle
                    checked={visibility.show_address}
                    onChange={(v) => setVisFlag('show_address', v)}
                    privateByDefault
                  />
                </div>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Private home or optional approved office address..."
                  className="ds-textarea"
                />
              </div>
            </div>
          </CollapsibleGroup>

          <CollapsibleGroup
            title="Biography, Skills &amp; LinkedIn"
            description="Optional biography, technical specialties, and LinkedIn link."
            defaultOpen={Boolean(bio || skills.length > 0 || linkedinUrl)}
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[13px] font-semibold text-theme-heading">Short Biography</label>
                  <VisibilityToggle checked={visibility.show_bio} onChange={(v) => setVisFlag('show_bio', v)} />
                </div>
                <textarea
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Approved background, specialization, or research focus..."
                  className="ds-textarea"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-theme-heading">Skills Visibility</span>
                  <VisibilityToggle checked={visibility.show_skills} onChange={(v) => setVisFlag('show_skills', v)} />
                </div>
                <StringListInput
                  label="Technical Skills / Focus Areas"
                  items={skills}
                  onChange={setSkills}
                  placeholder="e.g. PCB Design, RTOS, Computer Vision..."
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[13px] font-semibold text-theme-heading">LinkedIn Profile URL</label>
                  <VisibilityToggle checked={visibility.show_linkedin} onChange={(v) => setVisFlag('show_linkedin', v)} />
                </div>
                <input
                  type="url"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                  className="ds-input"
                />
              </div>
            </div>
          </CollapsibleGroup>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4">
            <h2 className="text-sm font-bold font-heading text-theme-heading uppercase tracking-wider border-b border-theme-border pb-3">
              Directory Order
            </h2>
            <div>
              <FieldLabel label="Display Order Priority" helper="Lower numbers display first" />
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="ds-input"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
