'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Search,
  Download,
  FileText,
  Eye,
  ExternalLink,
  Building,
  Mail,
  Phone,
  Clock,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import type {
  ApplicationStatusHistoryRow,
  InternshipApplicationRow,
  InternshipBatchRow,
  InternshipCycleRow,
  InternshipEnrollmentRow,
  InternshipProgramRow,
} from '@/lib/supabase/types';

const PIPELINE_STAGES = [
  { key: 'all', label: 'All Candidates' },
  { key: 'pending', label: 'New / Pending' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'rejected', label: 'Rejected' },
];

export default function InternshipApplicationsPipelinePage() {
  const [applications, setApplications] = React.useState<InternshipApplicationRow[]>([]);
  const [cycles, setCycles] = React.useState<InternshipCycleRow[]>([]);
  const [programs, setPrograms] = React.useState<InternshipProgramRow[]>([]);
  const [batches, setBatches] = React.useState<InternshipBatchRow[]>([]);
  const [enrollments, setEnrollments] = React.useState<InternshipEnrollmentRow[]>([]);

  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [selectedStage, setSelectedStage] = React.useState('all');
  const [selectedApp, setSelectedApp] = React.useState<InternshipApplicationRow | null>(null);
  const [updatingStatus, setUpdatingStatus] = React.useState(false);
  const [internalNotes, setInternalNotes] = React.useState('');
  const [assignCycleId, setAssignCycleId] = React.useState('');
  const [assignProgramId, setAssignProgramId] = React.useState('');
  const [assignBatchId, setAssignBatchId] = React.useState('');
  const [statusHistory, setStatusHistory] = React.useState<ApplicationStatusHistoryRow[]>([]);
  const [modalEnrollment, setModalEnrollment] = React.useState<InternshipEnrollmentRow | null>(null);
  const [actionBanner, setActionBanner] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [signedResumeUrl, setSignedResumeUrl] = React.useState<string | null>(null);
  const [resumeLoading, setResumeLoading] = React.useState(false);

  const fetchApplications = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedStage !== 'all') params.set('status', selectedStage);
      if (search) params.set('search', search);

      const res = await fetch(`/api/admin/internships/applications?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setApplications(data.applications || []);
        setCycles(data.cycles || []);
        setPrograms(data.programs || []);
        setBatches(data.batches || []);
        setEnrollments(data.enrollments || []);
      }
    } catch (err) {
      console.error('Error fetching applications:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedStage, search]);

  React.useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleOpenModal = async (app: InternshipApplicationRow) => {
    setSelectedApp(app);
    setActionBanner(null);
    setInternalNotes((app.metadata as any)?.internal_notes || '');
    setSignedResumeUrl(null);
    setStatusHistory([]);
    setModalEnrollment(null);

    const matchedProgram =
      programs.find((p) => p.id === app.program_id) ||
      programs.find(
        (p) => p.title.toLowerCase().trim() === (app.preferred_program || '').toLowerCase().trim()
      ) ||
      null;

    setAssignProgramId(app.program_id || matchedProgram?.id || '');
    setAssignCycleId(app.cycle_id || matchedProgram?.cycle_id || '');
    setAssignBatchId(app.batch_id || '');

    // Load status history + enrollment status
    fetch(`/api/admin/internships/applications?historyFor=${encodeURIComponent(app.id)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setStatusHistory(d.history || []);
          setModalEnrollment(d.enrollment || null);
        }
      })
      .catch(() => {});

    // Private resume signed URL
    const resumeTarget = app.resume_storage_path || app.resume_url;
    if (resumeTarget && !resumeTarget.startsWith('http')) {
      setResumeLoading(true);
      try {
        const res = await fetch(
          `/api/admin/internships/applications?resumePath=${encodeURIComponent(resumeTarget)}`
        );
        const data = await res.json();
        if (data.success && data.signedUrl) {
          setSignedResumeUrl(data.signedUrl);
        }
      } catch (err) {
        console.warn('Error fetching signed resume URL:', err);
      } finally {
        setResumeLoading(false);
      }
    } else if (resumeTarget && resumeTarget.startsWith('http')) {
      setSignedResumeUrl(resumeTarget);
    }
  };

  const handleUpdateStatus = async (newStatus: string, activateEnrollment = true) => {
    if (!selectedApp) return;
    setUpdatingStatus(true);
    setActionBanner(null);
    try {
      const res = await fetch('/api/admin/internships/applications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedApp.id,
          newStatus,
          notes: internalNotes,
          cycle_id: assignCycleId || null,
          program_id: assignProgramId || null,
          batch_id: assignBatchId || null,
          activateEnrollment,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update application');
      }

      setSelectedApp(data.application || { ...selectedApp, status: newStatus as any });
      if (data.internshipEnrollment) {
        setModalEnrollment(data.internshipEnrollment);
      }
      setActionBanner({
        text: data.message || `Updated to ${newStatus}`,
        type: data.message?.includes('cannot be activated') ? 'error' : 'success',
      });

      const histRes = await fetch(
        `/api/admin/internships/applications?historyFor=${encodeURIComponent(selectedApp.id)}`
      );
      const histData = await histRes.json();
      if (histData.success) setStatusHistory(histData.history || []);

      fetchApplications();
    } catch (err: unknown) {
      setActionBanner({
        text: err instanceof Error ? err.message : 'Status update failed',
        type: 'error',
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const resolveCycleName = (id: string | null | undefined) =>
    id ? cycles.find((c) => c.id === id)?.name || null : null;
  const resolveBatchName = (id: string | null | undefined) =>
    id ? batches.find((b) => b.id === id)?.batch_name || null : null;

  const filteredModalBatches = React.useMemo(() => {
    return batches.filter((b) => {
      const progMatch = !assignProgramId || b.program_id === assignProgramId;
      const cycleMatch = !assignCycleId || !b.cycle_id || b.cycle_id === assignCycleId;
      return progMatch && cycleMatch;
    });
  }, [batches, assignProgramId, assignCycleId]);

  const exportToCSV = () => {
    if (applications.length === 0) return;
    const headers = [
      'Application ID',
      'Full Name',
      'Email',
      'Phone',
      'College',
      'Branch',
      'Year of Study',
      'Preferred Program',
      'Mode',
      'Assigned Cycle',
      'Assigned Batch',
      'Status',
      'Enrolled',
      'Applied Date',
    ];
    const rows = applications.map((a) => {
      const enr = enrollments.find((e) => e.application_id === a.id);
      return [
        a.application_id,
        `"${(a.full_name || '').replace(/"/g, '""')}"`,
        a.email,
        a.phone,
        `"${(a.college || '').replace(/"/g, '""')}"`,
        `"${(a.branch || '').replace(/"/g, '""')}"`,
        a.year_of_study,
        `"${(a.preferred_program || '').replace(/"/g, '""')}"`,
        a.preferred_mode,
        `"${resolveCycleName(a.cycle_id) || ''}"`,
        `"${resolveBatchName(a.batch_id) || ''}"`,
        a.status,
        enr ? enr.status : 'not_enrolled',
        new Date(a.created_at).toISOString().slice(0, 10),
      ];
    });

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `HydroSync_Internship_Applicants_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-brand-secondary">
            Internship Candidate Pipeline
          </span>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
            Internship Applications ({applications.length})
          </h1>
          <p className="text-xs text-theme-muted mt-1">
            Review candidates, shortlist, assign to a seasonal cycle/program/batch, and create active enrollments only upon acceptance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={exportToCSV}
            variant="outline"
            size="sm"
            className="gap-2 text-xs"
            disabled={applications.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </Button>

          <Link href="/admin/internships/cycles">
            <Button size="sm" variant="outline" className="text-xs">
              Cycles
            </Button>
          </Link>

          <Link href="/admin/internships">
            <Button size="sm" variant="ghost" className="text-xs">
              Programs Catalog &rarr;
            </Button>
          </Link>
        </div>
      </div>

      {/* Stage Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {PIPELINE_STAGES.map((stage) => {
            const isSelected = selectedStage === stage.key;
            return (
              <button
                key={stage.key}
                type="button"
                onClick={() => setSelectedStage(stage.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border ${
                  isSelected
                    ? 'bg-theme-link/10 text-theme-link border-brand-primary/30'
                    : 'bg-theme-surface text-theme-muted hover:text-theme-heading border-theme-border'
                }`}
              >
                {stage.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-theme-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidates, college..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-theme-border bg-theme-surface text-xs text-theme-heading focus:outline-none focus:ring-1 focus:ring-brand-secondary"
          />
        </div>
      </div>

      {/* Pipeline Candidates Table */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-theme-bg/60 border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Tracking ID &amp; Candidate</th>
                <th className="py-3 px-4">College &amp; Branch</th>
                <th className="py-3 px-4">Program / Cycle / Batch</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-theme-border/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-theme-muted">
                    Loading candidate records...
                  </td>
                </tr>
              ) : applications.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-theme-muted">
                    No candidates found matching the selected filter.
                  </td>
                </tr>
              ) : (
                applications.map((app) => {
                  const enr = enrollments.find((e) => e.application_id === app.id);
                  const cycleName = resolveCycleName(app.cycle_id);
                  const batchName = resolveBatchName(app.batch_id);
                  return (
                    <tr
                      key={app.id}
                      className="hover:bg-theme-bg/50 transition-colors group cursor-pointer"
                      onClick={() => handleOpenModal(app)}
                    >
                      <td className="py-3.5 px-4">
                        <div>
                          <span className="font-mono text-[10px] text-brand-secondary block font-bold">
                            {app.application_id}
                          </span>
                          <span className="font-bold text-theme-heading text-sm block mt-0.5">
                            {app.full_name}
                          </span>
                          <span className="text-[11px] text-theme-muted block">{app.email}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-theme-body">
                        <div>
                          <span className="font-semibold text-theme-heading block">{app.college}</span>
                          <span className="text-[11px] text-theme-muted">
                            {app.branch} ({app.year_of_study})
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-theme-heading block">
                          {app.preferred_program}
                        </span>
                        {(cycleName || batchName) && (
                          <span className="text-[11px] font-mono text-theme-link block mt-0.5">
                            {[cycleName, batchName].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-theme-muted">
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-theme-bg border border-theme-border">
                          {app.preferred_mode}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-theme-muted text-[11px]">
                        {new Date(app.created_at).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-theme-bg border border-theme-border text-theme-body">
                            {app.status}
                          </span>
                          {enr && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                              <UserCheck className="h-3 w-3" /> Enrolled ({enr.status})
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-[11px] gap-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenModal(app);
                          }}
                        >
                          <Eye className="h-3 w-3" />
                          <span>Review</span>
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Candidate Review & Cycle/Batch Assignment Modal */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#07152B]/75">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 shadow-md space-y-5">
            <div className="flex items-start justify-between pb-4 border-b border-theme-border">
              <div>
                <span className="font-mono text-xs font-bold text-brand-secondary">
                  {selectedApp.application_id}
                </span>
                <h3 className="text-xl font-bold font-heading text-theme-heading mt-0.5">
                  {selectedApp.full_name}
                </h3>
                <p className="text-xs text-theme-muted">
                  Applied on{' '}
                  {new Date(selectedApp.created_at).toLocaleString('en-IN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                className="p-1.5 text-theme-muted hover:text-theme-heading rounded-lg text-lg"
              >
                &times;
              </button>
            </div>

            {actionBanner && (
              <div className={actionBanner.type === 'success' ? 'ds-alert-success' : 'ds-alert-error'}>
                {actionBanner.text}
              </div>
            )}

            {modalEnrollment && (
              <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Active Internship Enrollment linked (<strong className="capitalize">{modalEnrollment.status}</strong>).
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-theme-bg/60 border border-theme-border space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-theme-muted block">
                  Contact Information
                </span>
                <div className="flex items-center gap-2 text-theme-heading font-medium">
                  <Mail className="h-3.5 w-3.5 text-brand-secondary" />
                  <a href={`mailto:${selectedApp.email}`} className="hover:underline">
                    {selectedApp.email}
                  </a>
                </div>
                <div className="flex items-center gap-2 text-theme-heading font-medium">
                  <Phone className="h-3.5 w-3.5 text-brand-secondary" />
                  <a href={`tel:${selectedApp.phone}`} className="hover:underline">
                    {selectedApp.phone}
                  </a>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-theme-bg/60 border border-theme-border space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-theme-muted block">
                  Academic Credentials
                </span>
                <div className="flex items-center gap-2 text-theme-heading font-medium">
                  <Building className="h-3.5 w-3.5 text-emerald-500" />
                  <span>{selectedApp.college}</span>
                </div>
                <p className="text-theme-muted">
                  {selectedApp.branch} &bull; {selectedApp.year_of_study}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-theme-bg/60 border border-theme-border space-y-2 text-xs">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-theme-muted block">
                Submitted Track &amp; Preference
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-theme-heading text-sm">
                  {selectedApp.preferred_program}
                </span>
                <span className="px-2 py-0.5 rounded bg-brand-secondary/15 text-brand-secondary text-[11px] font-bold">
                  {selectedApp.preferred_mode}
                </span>
              </div>
              {selectedApp.additional_message && (
                <p className="text-theme-body italic mt-1 leading-relaxed pt-2 border-t border-theme-border/60">
                  &ldquo;{selectedApp.additional_message}&rdquo;
                </p>
              )}
            </div>

            {/* Assign Cycle, Program & Batch for Acceptance */}
            <div className="p-4 rounded-xl border border-theme-border bg-theme-bg space-y-3">
              <span className="text-xs font-bold text-theme-heading block">
                Cycle, Program &amp; Batch Assignment
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-theme-muted mb-1">Seasonal Cycle</label>
                  <Select
                    value={assignCycleId}
                    onChange={(e) => {
                      setAssignCycleId(e.target.value);
                      setAssignBatchId('');
                    }}
                    className="h-8 text-xs"
                  >
                    <option value="">Select cycle...</option>
                    {cycles.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label className="block text-[11px] text-theme-muted mb-1">Internship Program</label>
                  <Select
                    value={assignProgramId}
                    onChange={(e) => {
                      setAssignProgramId(e.target.value);
                      setAssignBatchId('');
                    }}
                    className="h-8 text-xs"
                  >
                    <option value="">Select program...</option>
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label className="block text-[11px] text-theme-muted mb-1">Assigned Batch</label>
                  <Select
                    value={assignBatchId}
                    onChange={(e) => setAssignBatchId(e.target.value)}
                    className="h-8 text-xs"
                  >
                    <option value="">Select batch (optional)...</option>
                    {filteredModalBatches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.batch_name || 'Batch'}
                        {b.start_date ? ` (${b.start_date})` : ''}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </div>

            {/* Private Resume / Portfolio Signed Preview */}
            <div className="p-3.5 rounded-xl border border-theme-border bg-theme-surface flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <FileText className="h-5 w-5 text-brand-secondary" />
                <div>
                  <span className="text-xs font-bold text-theme-heading block">
                    Private Resume / Portfolio Document
                  </span>
                  <span className="text-[11px] text-theme-muted">
                    {selectedApp.resume_storage_path || selectedApp.resume_url
                      ? 'Stored privately (time-limited signed access)'
                      : 'No document submitted'}
                  </span>
                </div>
              </div>

              {(selectedApp.resume_storage_path || selectedApp.resume_url) && (
                <div>
                  {resumeLoading ? (
                    <span className="text-xs text-theme-muted">Generating signed link...</span>
                  ) : signedResumeUrl ? (
                    <a
                      href={signedResumeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-brand-secondary text-white hover:bg-brand-secondary/90 transition-colors"
                    >
                      <span>Secure Signed URL</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="text-xs text-red-500">Unavailable</span>
                  )}
                </div>
              )}
            </div>

            {/* Internal Manager Notes */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-theme-heading uppercase tracking-wider">
                Evaluation Notes (Internal Only)
              </label>
              <textarea
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Interview notes, portfolio remarks, or batch instructions..."
                className="w-full px-3 py-2 rounded-lg border border-theme-border bg-theme-bg text-xs text-theme-heading"
              />
            </div>

            {/* Pipeline Actions */}
            <div className="space-y-2 pt-2 border-t border-theme-border">
              <span className="text-xs font-semibold text-theme-heading uppercase tracking-wider block">
                Candidate Actions:
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={updatingStatus}
                  onClick={() => handleUpdateStatus('under_review', false)}
                  className="text-xs"
                >
                  Mark Under Review
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={updatingStatus}
                  onClick={() => handleUpdateStatus('shortlisted', false)}
                  className="text-xs"
                >
                  Shortlist
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={updatingStatus}
                  onClick={() => handleUpdateStatus('accepted', true)}
                  className="text-xs"
                >
                  {selectedApp.status === 'accepted'
                    ? 'Assign Batch & Activate Enrollment'
                    : 'Accept & Enroll Intern'}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={updatingStatus}
                  onClick={() => handleUpdateStatus('rejected', false)}
                  className="text-xs"
                >
                  Reject
                </Button>
              </div>
            </div>

            {/* Status History Timeline */}
            {statusHistory.length > 0 && (
              <div className="pt-3 border-t border-theme-border space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-theme-heading">
                  <Clock className="h-3.5 w-3.5 text-theme-link" />
                  <span>Application Status History ({statusHistory.length})</span>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {statusHistory.map((h) => (
                    <div
                      key={h.id}
                      className="p-2.5 rounded-lg bg-theme-bg border border-theme-border text-[11px] flex flex-wrap items-center justify-between gap-2"
                    >
                      <span>
                        <strong className="text-theme-heading capitalize">{h.old_status}</strong> &rarr;{' '}
                        <strong className="text-theme-link capitalize">{h.new_status}</strong>
                        {h.changed_by_email ? ` (${h.changed_by_email})` : ''}
                        {h.notes ? ` · ${h.notes}` : ''}
                      </span>
                      <span className="font-mono text-theme-muted">
                        {new Date(h.created_at).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
