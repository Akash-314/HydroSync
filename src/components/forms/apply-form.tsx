'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import type { CourseRow, InternshipProgramRow, EventRow } from '@/lib/supabase/types';

export function ApplyForm({
  courses = [],
  internships = [],
  events = [],
}: {
  courses?: CourseRow[];
  internships?: InternshipProgramRow[];
  events?: EventRow[];
}) {
  const [category, setCategory] = React.useState<'internship' | 'course' | 'event'>(
    internships.length > 0 ? 'internship' : courses.length > 0 ? 'course' : 'internship'
  );
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [college, setCollege] = React.useState('');
  const [branch, setBranch] = React.useState('');
  const [yearOfStudy, setYearOfStudy] = React.useState('3rd Year');
  const [selectedItem, setSelectedItem] = React.useState('');
  const [preferredMode, setPreferredMode] = React.useState('Hybrid');
  const [message, setMessage] = React.useState('');
  const [consent, setConsent] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submittedRef, setSubmittedRef] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  const optionsList =
    category === 'internship'
      ? internships.map((i) => ({ id: i.id, title: i.title }))
      : category === 'course'
        ? courses.map((c) => ({ id: c.id, title: c.title }))
        : events.map((e) => ({ id: e.id, title: e.title }));

  React.useEffect(() => {
    setSelectedItem(optionsList[0]?.title || '');
  }, [category, internships.length, courses.length, events.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      let endpoint = '/api/internships';
      let payload: Record<string, unknown> = {};

      if (category === 'internship') {
        endpoint = '/api/internships';
        payload = {
          fullName,
          email,
          phone,
          college,
          branch: branch || 'Engineering',
          yearOfStudy,
          preferredProgram: selectedItem || 'General Technical Internship',
          preferredMode:
            preferredMode === 'Online' || preferredMode === 'Offline' ? preferredMode : 'Hybrid',
          additionalMessage: message,
          consent,
        };
      } else if (category === 'course') {
        endpoint = '/api/courses';
        payload = {
          fullName,
          email,
          phone,
          college,
          courseOfInterest: selectedItem || 'General Technical Training',
          learningMode:
            preferredMode === 'Online Live' || preferredMode === 'Hands-on Classroom'
              ? preferredMode
              : 'Hybrid',
          message,
          consent,
        };
      } else {
        endpoint = '/api/events';
        payload = {
          fullName,
          email,
          phone,
          college,
          eventOrClass: selectedItem || 'Workshop Registration',
          sessionType: 'Event',
          numberOfAttendees: 1,
          message,
          consent,
        };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Unable to submit application.');
      }

      setSubmittedRef(
        data.applicationId || data.enquiryId || data.registrationId || 'Submitted'
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission error.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="p-8 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 text-center">
        <div className="h-14 w-14 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto mb-4">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="text-xl font-bold font-heading text-theme-heading mb-2">
          Submission Recorded
        </h3>
        <p className="text-sm text-theme-muted max-w-md mx-auto mb-4 leading-relaxed">
          Thank you, <strong>{fullName}</strong>. Your submission has been saved under reference{' '}
          <span className="font-mono font-semibold text-theme-heading">{submittedRef}</span>.
        </p>
        <Button onClick={() => { setSubmittedRef(null); setMessage(''); }} variant="outline">
          Submit Another Request
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-500/10 text-red-500 text-xs flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-theme-heading mb-1.5">
          Application Category *
        </label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { key: 'internship', label: 'Internship' },
            { key: 'course', label: 'Course Enquiry' },
            { key: 'event', label: 'Event Registration' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCategory(tab.key as any)}
              className={`h-10 rounded-lg text-xs font-semibold border transition-colors ${
                category === tab.key
                  ? 'bg-brand-primary text-white border-brand-primary'
                  : 'bg-theme-bg border-theme-border text-theme-body hover:border-theme-link/40'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-theme-heading mb-1.5">Full Name *</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="ds-input"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-theme-heading mb-1.5">Email Address *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="ds-input"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-theme-heading mb-1.5">Mobile / WhatsApp Number *</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="ds-input"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-theme-heading mb-1.5">College / Organization *</label>
          <input
            type="text"
            required
            value={college}
            onChange={(e) => setCollege(e.target.value)}
            placeholder="Institution or company name"
            className="ds-input"
          />
        </div>
      </div>

      {category === 'internship' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium text-theme-heading mb-1.5">Branch / Degree *</label>
            <input
              type="text"
              required
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="e.g. ECE, CSE, EEE, Robotics"
              className="ds-input"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-theme-heading mb-1.5">Year of Study *</label>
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
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label className="block text-sm font-medium text-theme-heading mb-1.5">
            {category === 'internship' ? 'Select Internship Program *' : category === 'course' ? 'Select Course *' : 'Select Event *'}
          </label>
          {optionsList.length > 0 ? (
            <Select
              required
              value={selectedItem}
              onChange={(e) => setSelectedItem(e.target.value)}
            >
              {optionsList.map((o) => (
                <option key={o.id} value={o.title}>
                  {o.title}
                </option>
              ))}
            </Select>
          ) : (
            <input
              type="text"
              required
              value={selectedItem}
              onChange={(e) => setSelectedItem(e.target.value)}
              placeholder="Specify area or program interest"
              className="ds-input"
            />
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-theme-heading mb-1.5">Preferred Mode</label>
          <Select
            value={preferredMode}
            onChange={(e) => setPreferredMode(e.target.value)}
          >
            <option value="Hybrid">Hybrid</option>
            <option value="Online">Online</option>
            <option value="Offline">Offline</option>
          </Select>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-theme-heading mb-1.5">
          Additional Notes (Optional)
        </label>
        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Optional background, questions, or schedule preferences..."
          className="ds-textarea"
        />
      </div>

      <label className="flex items-start gap-2.5 text-xs text-theme-muted cursor-pointer">
        <input
          type="checkbox"
          required
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded accent-brand-primary"
        />
        <span>I confirm the above details are accurate and consent to HydroSync contacting me regarding this application.</span>
      </label>

      <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? 'Submitting Application...' : 'Submit Application'}
      </Button>
    </form>
  );
}
