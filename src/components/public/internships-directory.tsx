'use client';

import * as React from 'react';
import { Calendar, CheckCircle2, AlertCircle, ArrowRight, Upload, Sun, Snowflake } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { ContentEmptyState } from '@/components/shared/content-empty-state';
import { uploadResumeFromBrowser } from '@/lib/supabase/browser-storage';
import type {
  InternshipCycleRow,
  InternshipProgramRow,
  InternshipBatchRow,
  InternshipFormFieldRow,
  FaqRow,
} from '@/lib/supabase/types';

export function InternshipsDirectory({
  cycles = [],
  programs = [],
  batches = [],
  formFields = [],
  faqs = [],
}: {
  cycles?: InternshipCycleRow[];
  programs?: InternshipProgramRow[];
  batches?: InternshipBatchRow[];
  formFields?: InternshipFormFieldRow[];
  faqs?: FaqRow[];
}) {
  const [selectedCycleId, setSelectedCycleId] = React.useState('ALL');
  const [selectedDomain, setSelectedDomain] = React.useState('ALL');
  const domains = React.useMemo(
    () =>
      Array.from(
        new Set(
          programs
            .map((p) => p.category || p.domain)
            .filter((v): v is string => Boolean(v))
        )
      ),
    [programs]
  );

  const visiblePrograms = React.useMemo(() => {
    return programs.filter((p) => {
      const cycleOk = selectedCycleId === 'ALL' || p.cycle_id === selectedCycleId;
      const domainOk = selectedDomain === 'ALL' || (p.category || p.domain) === selectedDomain;
      return cycleOk && domainOk;
    });
  }, [programs, selectedCycleId, selectedDomain]);

  // Application form state
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [college, setCollege] = React.useState('');
  const [branch, setBranch] = React.useState('');
  const [yearOfStudy, setYearOfStudy] = React.useState('3rd Year');
  const [preferredProgram, setPreferredProgram] = React.useState(programs[0]?.title || '');
  const [preferredBatchId, setPreferredBatchId] = React.useState('');
  const [preferredMode, setPreferredMode] = React.useState<'Online' | 'Offline' | 'Hybrid'>('Hybrid');
  const [resumeUrl, setResumeUrl] = React.useState('');
  const [resumeStoragePath, setResumeStoragePath] = React.useState('');
  const [uploadingResume, setUploadingResume] = React.useState(false);
  const [additionalMessage, setAdditionalMessage] = React.useState('');
  const [customResponses, setCustomResponses] = React.useState<Record<string, string>>({});
  const [consent, setConsent] = React.useState(false);

  const [submitting, setSubmitting] = React.useState(false);
  const [submittedRef, setSubmittedRef] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);

  const selectedProgramObj = React.useMemo(
    () => programs.find((p) => p.title === preferredProgram) || programs[0] || null,
    [programs, preferredProgram]
  );

  const openBatchesForForm = React.useMemo(() => {
    if (!selectedProgramObj) return [];
    return batches.filter((b) => b.program_id === selectedProgramObj.id && b.is_active);
  }, [batches, selectedProgramObj]);

  const handleResumeFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    setFormError(null);
    const res = await uploadResumeFromBrowser(file, 'internship');
    if (res.success && res.path) {
      setResumeStoragePath(res.path);
    } else {
      setFormError(res.error || 'Resume upload failed.');
    }
    setUploadingResume(false);
    e.target.value = '';
  };

  const handleApplyClick = (progTitle: string) => {
    setPreferredProgram(progTitle);
    setPreferredBatchId('');
    const el = document.getElementById('internship-application');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);

    try {
      const customNote =
        Object.keys(customResponses).length > 0
          ? `\n\nAdditional Form Fields:\n${Object.entries(customResponses)
              .map(([k, v]) => `- ${k}: ${v}`)
              .join('\n')}`
          : '';

      const res = await fetch('/api/internships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          college,
          branch,
          yearOfStudy,
          preferredProgram: preferredProgram || 'General Engineering Internship',
          programId: selectedProgramObj?.id || null,
          cycleId: selectedProgramObj?.cycle_id || null,
          batchId: preferredBatchId || null,
          preferredMode,
          resumeUrl: resumeUrl.trim() || undefined,
          resumeStoragePath: resumeStoragePath.trim() || undefined,
          additionalMessage: `${additionalMessage}${customNote}`.trim(),
          consent,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to submit application');
      }
      setSubmittedRef(data.applicationId || 'Submitted');
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-16">
      {/* Published Seasonal Cycles (Hidden automatically when empty) */}
      {cycles.length > 0 && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-theme-link">
                Seasonal Cohorts
              </span>
              <h2 className="text-2xl font-bold font-heading text-theme-heading mt-0.5">
                Internship Cycles
              </h2>
            </div>

            {selectedCycleId !== 'ALL' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedCycleId('ALL')}
                className="text-xs self-start sm:self-auto"
              >
                Show All Cycles
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {cycles.map((c) => {
              const Icon = c.season === 'winter' ? Snowflake : Sun;
              const isSelected = selectedCycleId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCycleId(isSelected ? 'ALL' : c.id)}
                  className={`text-left rounded-2xl border p-5 transition-colors space-y-2 ${
                    isSelected
                      ? 'border-brand-primary bg-theme-link/5'
                      : 'border-theme-border bg-theme-surface hover:border-theme-link/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase text-theme-link font-semibold">
                      <Icon className="h-3.5 w-3.5" />
                      {c.season} {c.cycle_year}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border border-theme-border bg-theme-bg text-theme-heading">
                      {c.status}
                    </span>
                  </div>
                  <h3 className="text-base font-bold font-heading text-theme-heading">{c.name}</h3>
                  {c.description && (
                    <p className="text-xs text-theme-muted line-clamp-2">{c.description}</p>
                  )}
                  {(c.application_open_date || c.application_close_date || c.start_date || c.end_date) && (
                    <div className="text-[11px] font-mono text-theme-muted pt-1 space-y-0.5">
                      {(c.application_open_date || c.application_close_date) && (
                        <p>
                          Applications: {c.application_open_date || '—'} → {c.application_close_date || '—'}
                        </p>
                      )}
                      {(c.start_date || c.end_date) && (
                        <p>
                          Cohort: {c.start_date || '—'} → {c.end_date || '—'}
                        </p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {programs.length === 0 ? (
        <ContentEmptyState
          eyebrow="Internship Cohorts"
          title="No Open Internship Tracks Right Now"
          description="Published internship tracks and application windows appear here as soon as our engineering coordinators open an intake."
          ctaLabel="Submit General Application"
          ctaHref="#internship-application"
        />
      ) : (
        <div className="space-y-8">
          {domains.length > 1 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedDomain('ALL')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  selectedDomain === 'ALL'
                    ? 'bg-brand-primary text-white border-brand-primary'
                    : 'bg-theme-surface border-theme-border text-theme-muted hover:text-theme-heading'
                }`}
              >
                All Tracks ({programs.length})
              </button>
              {domains.map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => setSelectedDomain(dom)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    selectedDomain === dom
                      ? 'bg-brand-primary text-white border-brand-primary'
                      : 'bg-theme-surface border-theme-border text-theme-muted hover:text-theme-heading'
                  }`}
                >
                  {dom}
                </button>
              ))}
            </div>
          )}

          {/* Conditionally Rendered Program Cards */}
          <div className="space-y-8">
            {visiblePrograms.map((prog) => {
              const prereqs = Array.isArray(prog.prerequisites) ? prog.prerequisites.filter(Boolean) : [];
              const benefits = Array.isArray(prog.benefits) ? prog.benefits.filter(Boolean) : [];
              const outcomes = Array.isArray(prog.learning_outcomes) ? prog.learning_outcomes.filter(Boolean) : [];
              const techs = Array.isArray(prog.technologies) ? prog.technologies.filter(Boolean) : [];
              const progBatches = batches.filter((b) => b.program_id === prog.id);
              const badge = prog.category || prog.domain;
              const cycleInfo = prog.cycle_id ? cycles.find((c) => c.id === prog.cycle_id) : null;

              return (
                <div
                  key={prog.id}
                  className="rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 space-y-6"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className={prog.cover_image_url ? 'lg:col-span-8 space-y-3' : 'lg:col-span-12 space-y-3'}>
                      <div className="flex flex-wrap gap-2">
                        {cycleInfo && (
                          <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                            {cycleInfo.name}
                          </span>
                        )}
                        {badge && (
                          <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-link/10 text-theme-link">
                            {badge}
                          </span>
                        )}
                        {prog.duration && (
                          <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-bg border border-theme-border text-theme-muted">
                            {prog.duration}
                          </span>
                        )}
                        {prog.mode && (
                          <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-bg border border-theme-border text-theme-muted">
                            {prog.mode}
                          </span>
                        )}
                        {prog.seats_available !== null && prog.seats_available !== undefined && (
                          <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-theme-bg border border-theme-border text-theme-muted">
                            {prog.seats_available} Seats
                          </span>
                        )}
                      </div>

                      <h2 className="text-2xl sm:text-3xl font-bold font-heading text-theme-heading">
                        {prog.title}
                      </h2>

                      {(prog.short_description || prog.detailed_description) && (
                        <p className="text-sm sm:text-base text-theme-muted leading-relaxed whitespace-pre-line">
                          {prog.detailed_description || prog.short_description}
                        </p>
                      )}
                    </div>

                    {prog.cover_image_url && (
                      <div className="lg:col-span-4">
                        <img
                          src={prog.cover_image_url}
                          alt={prog.title}
                          className="w-full rounded-xl border border-theme-border aspect-video object-cover"
                        />
                      </div>
                    )}
                  </div>

                  {/* Optional Subsections — rendered strictly ONLY when populated */}
                  {(prog.eligibility ||
                    prog.hardware_package ||
                    prog.stipend_info ||
                    prog.application_deadline ||
                    prereqs.length > 0 ||
                    benefits.length > 0 ||
                    outcomes.length > 0 ||
                    techs.length > 0 ||
                    progBatches.length > 0) && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-theme-border">
                      {prog.eligibility && (
                        <div className="space-y-1">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-theme-muted">Eligibility</h3>
                          <p className="text-sm text-theme-body">{prog.eligibility}</p>
                        </div>
                      )}
                      {prog.stipend_info && (
                        <div className="space-y-1">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-theme-muted">Stipend</h3>
                          <p className="text-sm text-theme-body">{prog.stipend_info}</p>
                        </div>
                      )}
                      {prog.hardware_package && (
                        <div className="space-y-1">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-theme-muted">Hardware Package</h3>
                          <p className="text-sm text-theme-body">{prog.hardware_package}</p>
                        </div>
                      )}
                      {prog.application_deadline && (
                        <div className="space-y-1">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-theme-muted">Application Deadline</h3>
                          <p className="text-sm text-theme-body font-mono">
                            {new Date(prog.application_deadline).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </p>
                        </div>
                      )}
                      {outcomes.length > 0 && (
                        <div className="space-y-1.5">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-theme-muted">Skills &amp; Outcomes</h3>
                          <ul className="list-disc pl-5 text-sm text-theme-body space-y-1">
                            {outcomes.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {prereqs.length > 0 && (
                        <div className="space-y-1.5">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-theme-muted">Prerequisites</h3>
                          <ul className="list-disc pl-5 text-sm text-theme-body space-y-1">
                            {prereqs.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {benefits.length > 0 && (
                        <div className="space-y-1.5">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-theme-muted">Benefits</h3>
                          <ul className="list-disc pl-5 text-sm text-theme-body space-y-1">
                            {benefits.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {techs.length > 0 && (
                        <div className="space-y-1.5">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-theme-muted">Technologies</h3>
                          <div className="flex flex-wrap gap-1.5">
                            {techs.map((t, i) => (
                              <span key={i} className="px-2 py-0.5 rounded text-xs font-mono bg-theme-bg border border-theme-border">
                                {t}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {progBatches.length > 0 && (
                        <div className="md:col-span-2 space-y-2">
                          <h3 className="text-xs font-mono uppercase tracking-wider text-theme-muted">Available Batches</h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {progBatches.map((b) => (
                              <div key={b.id} className="p-3 rounded-xl border border-theme-border bg-theme-bg text-xs space-y-1">
                                <span className="font-bold text-theme-heading block">
                                  {b.batch_name || b.batch_code || 'Batch'}
                                </span>
                                {(b.start_date || b.schedule || b.mode) && (
                                  <span className="text-theme-muted inline-flex items-center gap-1.5">
                                    <Calendar className="h-3.5 w-3.5" />
                                    {[b.start_date, b.mode, b.schedule].filter(Boolean).join(' · ')}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {prog.applications_enabled !== false && (
                    <div className="pt-2">
                      <Button
                        type="button"
                        onClick={() => handleApplyClick(prog.title)}
                        className="gap-2"
                      >
                        <span>Apply for This Track</span>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Published Internship FAQs */}
      {faqs.length > 0 && (
        <div className="space-y-6 pt-8 border-t border-theme-border">
          <h2 className="text-2xl font-bold font-heading text-theme-heading">
            Internship FAQs
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {faqs.map((faq) => (
              <div key={faq.id} className="rounded-xl border border-theme-border bg-theme-surface p-5 space-y-2">
                <h3 className="text-sm font-bold text-theme-heading">{faq.question}</h3>
                <p className="text-xs text-theme-muted leading-relaxed whitespace-pre-line">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Internship Application Form */}
      <div id="internship-application" className="rounded-2xl border border-theme-border bg-theme-surface p-8 sm:p-10 max-w-3xl mx-auto">
        <div className="mb-6">
          <span className="text-xs font-mono uppercase tracking-wider text-theme-link">
            Candidate Submission
          </span>
          <h2 className="text-2xl font-bold font-heading text-theme-heading mt-1">
            Internship Application Form
          </h2>
        </div>

        {submittedRef ? (
          <div className="p-6 rounded-xl border border-emerald-500/30 bg-emerald-500/5 text-center space-y-3">
            <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
            <h3 className="text-lg font-bold text-theme-heading">Application Received</h3>
            <p className="text-xs text-theme-muted">
              Reference ID: <span className="font-mono font-semibold text-theme-heading">{submittedRef}</span>
            </p>
            <Button type="button" variant="outline" size="sm" onClick={() => setSubmittedRef(null)}>
              Submit Another Application
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="p-3 rounded-lg border border-red-500/30 bg-red-500/10 text-red-500 text-xs flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-theme-heading mb-1">Full Legal Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-theme-heading mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="ds-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-theme-heading mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="ds-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-theme-heading mb-1">College / Institution *</label>
                <input
                  type="text"
                  required
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  className="ds-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-theme-heading mb-1">Department / Branch *</label>
                <input
                  type="text"
                  required
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="e.g. ECE, CSE, EEE"
                  className="ds-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-theme-heading mb-1">Year of Study *</label>
                <Select
                  value={yearOfStudy}
                  onChange={(e) => setYearOfStudy(e.target.value)}
                >
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="Final Year">Final Year</option>
                  <option value="Graduate">Graduate</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-theme-heading mb-1">Preferred Program *</label>
                {programs.length > 0 ? (
                  <Select
                    required
                    value={preferredProgram}
                    onChange={(e) => setPreferredProgram(e.target.value)}
                  >
                    {programs.map((p) => (
                      <option key={p.id} value={p.title}>
                        {p.title}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <input
                    type="text"
                    required
                    value={preferredProgram}
                    onChange={(e) => setPreferredProgram(e.target.value)}
                    placeholder="Specify domain or track interest"
                    className="ds-input"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-theme-heading mb-1">Preferred Mode *</label>
                <Select
                  value={preferredMode}
                  onChange={(e) => setPreferredMode(e.target.value as any)}
                >
                  <option value="Hybrid">Hybrid</option>
                  <option value="Online">Online</option>
                  <option value="Offline">Offline</option>
                </Select>
              </div>
            </div>

            {openBatchesForForm.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-theme-heading mb-1">
                  Preferred Batch (Optional)
                </label>
                <Select
                  value={preferredBatchId}
                  onChange={(e) => setPreferredBatchId(e.target.value)}
                >
                  <option value="">Any upcoming open batch</option>
                  {openBatchesForForm.map((b) => (
                    <option key={b.id} value={b.id}>
                      {[b.batch_name || b.batch_code || 'Batch', b.start_date ? `Starts ${b.start_date}` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </option>
                  ))}
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-medium text-theme-heading">
                Resume / Portfolio {selectedProgramObj?.resume_required ? '*' : '(Optional)'}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <label className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-dashed border-theme-border bg-theme-bg text-xs font-medium text-theme-heading cursor-pointer hover:border-theme-link">
                  <Upload className="h-3.5 w-3.5 text-theme-link" />
                  <span>
                    {uploadingResume
                      ? 'Uploading private file...'
                      : resumeStoragePath
                        ? 'Private PDF Uploaded (Replace)'
                        : 'Upload PDF/DOCX (Max 10MB)'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.zip"
                    onChange={handleResumeFileUpload}
                    className="hidden"
                  />
                </label>

                <input
                  type="url"
                  required={Boolean(selectedProgramObj?.resume_required) && !resumeStoragePath}
                  value={resumeUrl}
                  onChange={(e) => setResumeUrl(e.target.value)}
                  placeholder="Or paste https://drive.google.com/... link"
                  className="ds-input"
                />
              </div>
              {resumeStoragePath && (
                <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                  Private attachment saved securely: {resumeStoragePath}
                </p>
              )}
            </div>

            {/* Dynamic Configurable Form Fields from Admin */}
            {formFields
              .filter(
                (f) =>
                  ![
                    'full_name',
                    'email',
                    'phone',
                    'college',
                    'branch',
                    'year_of_study',
                    'preferred_program',
                    'preferred_mode',
                    'resume',
                    'additional_message',
                    'consent',
                  ].includes(f.field_key)
              )
              .map((field) => {
                const opts = Array.isArray(field.options) ? (field.options as string[]) : [];
                return (
                  <div key={field.id}>
                    <label className="block text-xs font-medium text-theme-heading mb-1">
                      {field.label} {field.is_required ? '*' : '(Optional)'}
                    </label>
                    {field.field_type === 'textarea' ? (
                      <textarea
                        rows={2}
                        required={field.is_required}
                        placeholder={field.placeholder || ''}
                        value={customResponses[field.label] || ''}
                        onChange={(e) =>
                          setCustomResponses((prev) => ({ ...prev, [field.label]: e.target.value }))
                        }
                        className="w-full p-3 rounded-lg border border-theme-border bg-theme-bg text-sm text-theme-body"
                      />
                    ) : field.field_type === 'select' && opts.length > 0 ? (
                      <Select
                        required={field.is_required}
                        value={customResponses[field.label] || ''}
                        onChange={(e) =>
                          setCustomResponses((prev) => ({ ...prev, [field.label]: e.target.value }))
                        }
                      >
                        <option value="">Select...</option>
                        {opts.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      <input
                        type={field.field_type === 'email' ? 'email' : field.field_type === 'tel' ? 'tel' : 'text'}
                        required={field.is_required}
                        placeholder={field.placeholder || ''}
                        value={customResponses[field.label] || ''}
                        onChange={(e) =>
                          setCustomResponses((prev) => ({ ...prev, [field.label]: e.target.value }))
                        }
                        className="ds-input"
                      />
                    )}
                  </div>
                );
              })}

            <div>
              <label className="block text-xs font-medium text-theme-heading mb-1">
                Statement of Interest / Additional Notes (Optional)
              </label>
              <textarea
                rows={3}
                value={additionalMessage}
                onChange={(e) => setAdditionalMessage(e.target.value)}
                className="ds-textarea"
              />
            </div>

            <label className="flex items-start gap-2 text-xs text-theme-muted cursor-pointer">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand-primary"
              />
              <span>I verify all details are accurate and consent to HydroSync evaluating this application.</span>
            </label>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Submitting Application...' : 'Submit Internship Application'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
