'use client';

import * as React from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Eye,
  CheckCircle2,
  EyeOff,
  Archive,
  X,
  Save,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import {
  CollapsibleGroup,
  FieldLabel,
  MediaUploadField,
  StatusAlert,
  StringListInput,
} from '@/components/admin/cms-ui';
import { toSlug } from '@/lib/cms/validators';
import type { ContentStatus } from '@/lib/supabase/types';

export type TemplateFieldType =
  | 'text'
  | 'slug'
  | 'textarea'
  | 'number'
  | 'url'
  | 'select'
  | 'checkbox'
  | 'image'
  | 'file'
  | 'stringList';

export interface TemplateFieldConfig {
  key: string;
  label: string;
  type: TemplateFieldType;
  required?: boolean;
  helper?: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  bucket?: string;
  folder?: string;
  group?: 'primary' | 'details' | 'media';
  defaultBoolean?: boolean;
}

export interface CollectionTemplateConfig {
  collection:
    | 'services'
    | 'live_classes'
    | 'learning_resources'
    | 'careers'
    | 'certifications'
    | 'institutional_programs'
    | 'testimonials'
    | 'partners'
    | 'faqs';
  eyebrow: string;
  title: string;
  subtitle: string;
  publicRoute: string;
  primaryKey: string;
  secondaryKey?: string;
  slugSourceKey?: string;
  addButtonLabel: string;
  emptyHeadline: string;
  emptyDescription: string;
  fields: TemplateFieldConfig[];
}

const TEMPLATES: Record<CollectionTemplateConfig['collection'], CollectionTemplateConfig> = {
  services: {
    collection: 'services',
    eyebrow: 'Engineering & Technical Services',
    title: 'Services Management',
    subtitle: 'Manage actual HydroSync engineering, prototyping, and institutional training services.',
    publicRoute: '/services',
    primaryKey: 'title',
    secondaryKey: 'category',
    slugSourceKey: 'title',
    addButtonLabel: 'Add Service',
    emptyHeadline: 'No services published or drafted yet',
    emptyDescription: 'Click "Add Service" to create a service with just a title and any verified scope details.',
    fields: [
      { key: 'title', label: 'Service Title', type: 'text', required: true, group: 'primary', placeholder: 'e.g. Custom Embedded Firmware Engineering' },
      { key: 'slug', label: 'URL Slug', type: 'slug', group: 'primary', helper: 'Auto-generated if left blank' },
      { key: 'category', label: 'Category', type: 'text', group: 'primary', placeholder: 'e.g. Hardware R&D, Training' },
      { key: 'summary', label: 'Short Summary', type: 'textarea', group: 'primary', placeholder: 'Concise overview displayed on service card...' },
      { key: 'detailed_scope', label: 'Detailed Scope & Architecture', type: 'textarea', group: 'details' },
      { key: 'features', label: 'Key Capabilities / Features', type: 'stringList', group: 'details', placeholder: 'Add capability...' },
      { key: 'deliverables', label: 'Deliverables', type: 'stringList', group: 'details', placeholder: 'Add deliverable...' },
      { key: 'technologies', label: 'Technologies / Platforms', type: 'stringList', group: 'details', placeholder: 'Add platform...' },
      { key: 'image_url', label: 'Service Image', type: 'image', bucket: 'public-assets', folder: 'services', group: 'media' },
      { key: 'cta_text', label: 'CTA Button Label', type: 'text', group: 'media', placeholder: 'Optional e.g. Request Consultation' },
      { key: 'cta_url', label: 'CTA Destination URL', type: 'text', group: 'media', placeholder: 'Optional e.g. /contact' },
      { key: 'display_order', label: 'Display Order', type: 'number', group: 'media' },
    ],
  },
  live_classes: {
    collection: 'live_classes',
    eyebrow: 'Synchronous Instruction',
    title: 'Live Classes Management',
    subtitle: 'Schedule verified live technical sessions, instructor metadata, meeting links, and recordings.',
    publicRoute: '/live-classes',
    primaryKey: 'title',
    secondaryKey: 'subject',
    slugSourceKey: 'title',
    addButtonLabel: 'Add Live Class',
    emptyHeadline: 'No live classes scheduled yet',
    emptyDescription: 'Add live class schedules, instructor names, and joining links when a session is active.',
    fields: [
      { key: 'title', label: 'Class Title', type: 'text', required: true, group: 'primary', placeholder: 'e.g. Live STM32 Interrupt & DMA Clinic' },
      { key: 'slug', label: 'URL Slug', type: 'slug', group: 'primary' },
      { key: 'subject', label: 'Subject / Track', type: 'text', group: 'primary', placeholder: 'e.g. Embedded Systems' },
      { key: 'description', label: 'Session Description', type: 'textarea', group: 'primary' },
      { key: 'schedule', label: 'Schedule / Timing', type: 'text', group: 'details', placeholder: 'e.g. Saturdays, 6:00 PM IST' },
      { key: 'duration', label: 'Duration', type: 'text', group: 'details', placeholder: 'e.g. 90 Minutes' },
      { key: 'instructor', label: 'Instructor', type: 'text', group: 'details', placeholder: 'Optional verified instructor name' },
      { key: 'meeting_url', label: 'Live Meeting URL', type: 'url', group: 'media', placeholder: 'https://meet.google.com/...' },
      { key: 'recorded_url', label: 'Recorded Lecture URL', type: 'url', group: 'media', placeholder: 'Optional recording URL' },
      { key: 'display_order', label: 'Display Order', type: 'number', group: 'media' },
    ],
  },
  learning_resources: {
    collection: 'learning_resources',
    eyebrow: 'Study Guides, eBooks & Documentation',
    title: 'Learning Resources',
    subtitle: 'Upload approved technical PDFs, datasheets, lab notes, or verified external study links.',
    publicRoute: '/blog',
    primaryKey: 'title',
    secondaryKey: 'category',
    slugSourceKey: 'title',
    addButtonLabel: 'Add Resource',
    emptyHeadline: 'No learning resources added yet',
    emptyDescription: 'Upload approved study PDFs or link technical reference documentation.',
    fields: [
      { key: 'title', label: 'Resource Title', type: 'text', required: true, group: 'primary', placeholder: 'e.g. ESP32 Hardware Bring-Up Checklist' },
      { key: 'slug', label: 'URL Slug', type: 'slug', group: 'primary' },
      { key: 'category', label: 'Category', type: 'text', group: 'primary', placeholder: 'e.g. Lab Manual, Notes, Guide' },
      { key: 'description', label: 'Description', type: 'textarea', group: 'primary' },
      { key: 'file_url', label: 'Downloadable PDF / Document', type: 'file', bucket: 'resource-files', folder: 'guides', group: 'media' },
      { key: 'external_url', label: 'External Resource URL', type: 'url', group: 'media', placeholder: 'https://...' },
      { key: 'display_order', label: 'Display Order', type: 'number', group: 'media' },
    ],
  },
  careers: {
    collection: 'careers',
    eyebrow: 'Hiring & Open Engineering Roles',
    title: 'Careers Management',
    subtitle: 'Publish open engineering, teaching, or operations roles. Empty states appear automatically when hiring is closed.',
    publicRoute: '/careers',
    primaryKey: 'title',
    secondaryKey: 'department',
    slugSourceKey: 'title',
    addButtonLabel: 'Add Job Opening',
    emptyHeadline: 'No job openings created yet',
    emptyDescription: 'Create role openings with optional eligibility, requirements, and application availability.',
    fields: [
      { key: 'title', label: 'Job Title', type: 'text', required: true, group: 'primary', placeholder: 'e.g. Junior Embedded Firmware Engineer' },
      { key: 'slug', label: 'URL Slug', type: 'slug', group: 'primary' },
      { key: 'department', label: 'Department', type: 'text', group: 'primary', placeholder: 'e.g. Firmware, Robotics, Training' },
      { key: 'location', label: 'Location / Work Mode', type: 'text', group: 'primary', placeholder: 'e.g. Bengaluru / Hybrid' },
      { key: 'employment_type', label: 'Employment Type', type: 'text', group: 'details', placeholder: 'e.g. Full-time, Part-time, Contract' },
      { key: 'description', label: 'Role Description', type: 'textarea', group: 'details' },
      { key: 'eligibility', label: 'Eligibility', type: 'textarea', group: 'details' },
      { key: 'requirements', label: 'Key Requirements', type: 'stringList', group: 'details', placeholder: 'Add requirement...' },
      { key: 'applications_enabled', label: 'Accepting Applications', type: 'checkbox', group: 'media', defaultBoolean: true },
      { key: 'display_order', label: 'Display Order', type: 'number', group: 'media' },
    ],
  },
  certifications: {
    collection: 'certifications',
    eyebrow: 'Credentials & Institutional Recognition',
    title: 'Certifications Management',
    subtitle: 'Manage official HydroSync credential programs, standards, and verified recognition details.',
    publicRoute: '/certifications',
    primaryKey: 'title',
    secondaryKey: 'recognition_details',
    slugSourceKey: 'title',
    addButtonLabel: 'Add Certification',
    emptyHeadline: 'No certifications published yet',
    emptyDescription: 'Add verified certification details, sample credential previews, or recognition information.',
    fields: [
      { key: 'title', label: 'Certification Title', type: 'text', required: true, group: 'primary', placeholder: 'e.g. Certificate of Industrial IoT Completion' },
      { key: 'slug', label: 'URL Slug', type: 'slug', group: 'primary' },
      { key: 'recognition_details', label: 'Recognition / Issuing Authority', type: 'text', group: 'primary', placeholder: 'e.g. HydroSync Innovations LLP' },
      { key: 'description', label: 'Description & Evaluation Basis', type: 'textarea', group: 'details' },
      { key: 'verification_info', label: 'Verification Instructions', type: 'textarea', group: 'details', placeholder: 'Only specify verification steps that actually exist' },
      { key: 'image_url', label: 'Certificate Specimen Image', type: 'image', bucket: 'public-assets', folder: 'certifications', group: 'media' },
      { key: 'display_order', label: 'Display Order', type: 'number', group: 'media' },
    ],
  },
  institutional_programs: {
    collection: 'institutional_programs',
    eyebrow: 'Academic Outreach — Schools & Colleges',
    title: 'Institutional Programs',
    subtitle: 'Manage STEM workshops, lab setups, guest lectures, and MoU programs for Schools and Colleges.',
    publicRoute: '/for-schools',
    primaryKey: 'title',
    secondaryKey: 'audience',
    slugSourceKey: 'title',
    addButtonLabel: 'Add Academic Program',
    emptyHeadline: 'No institutional programs created yet',
    emptyDescription: 'Create STEM school modules or college MoU / FDP programs and assign their target audience.',
    fields: [
      { key: 'title', label: 'Program Title', type: 'text', required: true, group: 'primary', placeholder: 'e.g. Campus Embedded Systems Lab Establishment' },
      { key: 'slug', label: 'URL Slug', type: 'slug', group: 'primary' },
      {
        key: 'audience',
        label: 'Target Audience',
        type: 'select',
        group: 'primary',
        options: [
          { value: 'school', label: 'For Schools (/for-schools)' },
          { value: 'college', label: 'For Colleges (/for-colleges)' },
          { value: 'both', label: 'Both Schools & Colleges' },
        ],
      },
      { key: 'program_type', label: 'Program Format', type: 'text', group: 'primary', placeholder: 'e.g. Workshop, Lab Setup, FDP, Guest Lecture' },
      { key: 'description', label: 'Program Description', type: 'textarea', group: 'details' },
      { key: 'highlights', label: 'Key Program Highlights', type: 'stringList', group: 'details', placeholder: 'Add highlight...' },
      { key: 'image_url', label: 'Program Image', type: 'image', bucket: 'public-assets', folder: 'institutional', group: 'media' },
      { key: 'cta_text', label: 'CTA Button Label', type: 'text', group: 'media', placeholder: 'Optional e.g. Request Institutional Proposal' },
      { key: 'cta_url', label: 'CTA Destination', type: 'text', group: 'media', placeholder: 'Optional e.g. /contact' },
      { key: 'display_order', label: 'Display Order', type: 'number', group: 'media' },
    ],
  },
  testimonials: {
    collection: 'testimonials',
    eyebrow: 'Approved Stakeholder Feedback',
    title: 'Testimonials Management',
    subtitle: 'Publish only verified, authorized participant or partner testimonials. Unapproved drafts remain hidden.',
    publicRoute: '/testimonials',
    primaryKey: 'author_name',
    secondaryKey: 'organization',
    addButtonLabel: 'Add Testimonial',
    emptyHeadline: 'No testimonials stored yet',
    emptyDescription: 'Add authorized quotes from real students, institutions, or clients when permission is obtained.',
    fields: [
      { key: 'author_name', label: 'Author Full Name', type: 'text', required: true, group: 'primary', placeholder: 'Verified name' },
      { key: 'quote', label: 'Approved Feedback Quote', type: 'textarea', required: true, group: 'primary' },
      { key: 'author_title', label: 'Role / Batch', type: 'text', group: 'details', placeholder: 'Optional e.g. Hardware Intern' },
      { key: 'organization', label: 'Organization / College', type: 'text', group: 'details' },
      { key: 'rating', label: 'Rating (1–5, optional)', type: 'number', group: 'details' },
      { key: 'avatar_url', label: 'Authorized Photo', type: 'image', bucket: 'public-assets', folder: 'testimonials', group: 'media' },
      { key: 'is_featured', label: 'Feature on Homepage', type: 'checkbox', group: 'media', defaultBoolean: false },
      { key: 'display_order', label: 'Display Order', type: 'number', group: 'media' },
    ],
  },
  partners: {
    collection: 'partners',
    eyebrow: 'Ecosystem & Academic Alliances',
    title: 'Partners Management',
    subtitle: 'Add only genuine partner institutions, labs, or industry collaborators.',
    publicRoute: '/partners',
    primaryKey: 'name',
    secondaryKey: 'partner_type',
    addButtonLabel: 'Add Partner',
    emptyHeadline: 'No partners published yet',
    emptyDescription: 'Add verified college, school, or industry partners along with approved logos.',
    fields: [
      { key: 'name', label: 'Organization Name', type: 'text', required: true, group: 'primary', placeholder: 'Official partner name' },
      { key: 'partner_type', label: 'Partnership Category', type: 'text', group: 'primary', placeholder: 'e.g. Academic Institution, Technology Partner' },
      { key: 'description', label: 'Collaboration Scope', type: 'textarea', group: 'details' },
      { key: 'website', label: 'Partner Website URL', type: 'url', group: 'media', placeholder: 'https://...' },
      { key: 'logo_url', label: 'Approved Partner Logo', type: 'image', bucket: 'public-assets', folder: 'partners', group: 'media' },
      { key: 'display_order', label: 'Display Order', type: 'number', group: 'media' },
    ],
  },
  faqs: {
    collection: 'faqs',
    eyebrow: 'Frequently Asked Questions',
    title: 'FAQ Management',
    subtitle: 'Manage verified company FAQs for Admissions, Courses, Internships, and Institutional inquiries.',
    publicRoute: '/faq',
    primaryKey: 'question',
    secondaryKey: 'category',
    addButtonLabel: 'Add FAQ',
    emptyHeadline: 'No FAQs published yet',
    emptyDescription: 'Create clear Q&A pairs for public /faq and program pages.',
    fields: [
      { key: 'question', label: 'Question', type: 'text', required: true, group: 'primary', placeholder: 'Clear question asked by prospective learners...' },
      { key: 'answer', label: 'Answer', type: 'textarea', required: true, group: 'primary', placeholder: 'Accurate, concise response...' },
      { key: 'category', label: 'Category', type: 'text', group: 'details', placeholder: 'e.g. Courses, Internships, General' },
      { key: 'display_order', label: 'Display Order', type: 'number', group: 'details' },
    ],
  },
};

export function CollectionCmsManager({
  collection,
  initialItems = [],
}: {
  collection: CollectionTemplateConfig['collection'];
  initialItems?: Record<string, any>[];
}) {
  const cfg = TEMPLATES[collection];
  const [items, setItems] = React.useState<Record<string, any>[]>(initialItems);
  const [loading, setLoading] = React.useState(false);
  const [message, setMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Modal / Drawer Editor state
  const [editingItem, setEditingItem] = React.useState<Record<string, any> | null>(null);
  const [formState, setFormState] = React.useState<Record<string, any>>({});
  const [slugEdited, setSlugEdited] = React.useState(false);
  const [previewItem, setPreviewItem] = React.useState<Record<string, any> | null>(null);

  const reloadItems = async () => {
    try {
      const res = await fetch(`/api/admin/collections/${collection}`);
      const data = await res.json();
      if (data.success) setItems(data.items || []);
    } catch {
      // ignore
    }
  };

  const openCreate = () => {
    const empty: Record<string, any> = { status: 'draft' };
    cfg.fields.forEach((f) => {
      if (f.type === 'stringList') empty[f.key] = [];
      else if (f.type === 'checkbox') empty[f.key] = f.defaultBoolean ?? false;
      else if (f.type === 'select' && f.options?.length) empty[f.key] = f.options[0].value;
      else empty[f.key] = '';
    });
    setEditingItem({ _isNew: true });
    setSlugEdited(false);
    setFormState(empty);
  };

  const openEdit = (item: Record<string, any>) => {
    const next: Record<string, any> = { ...item };
    cfg.fields.forEach((f) => {
      if (f.type === 'stringList') {
        next[f.key] = Array.isArray(item[f.key]) ? item[f.key] : [];
      } else if (f.type === 'checkbox') {
        next[f.key] = Boolean(item[f.key]);
      } else if (next[f.key] === null || next[f.key] === undefined) {
        next[f.key] = '';
      }
    });
    setEditingItem(item);
    setSlugEdited(Boolean(item.slug));
    setFormState(next);
  };

  const updateField = (field: TemplateFieldConfig, value: any) => {
    setFormState((prev) => {
      const updated = { ...prev, [field.key]: value };
      if (editingItem?._isNew && cfg.slugSourceKey === field.key && !slugEdited) {
        updated.slug = toSlug(String(value || ''));
      }
      return updated;
    });
  };

  const handleSave = async (targetStatus: ContentStatus) => {
    setLoading(true);
    setMessage(null);
    try {
      const payload = { ...formState, status: targetStatus };
      const isNew = Boolean(editingItem?._isNew);
      const res = await fetch(`/api/admin/collections/${collection}`, {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save item');
      }

      setMessage({
        text:
          targetStatus === 'published'
            ? 'Item published to public site.'
            : targetStatus === 'archived'
              ? 'Item archived.'
              : 'Draft saved cleanly.',
        type: 'success',
      });
      setEditingItem(null);
      await reloadItems();
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Save error', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Permanently delete this record?')) return;
    try {
      const res = await fetch(`/api/admin/collections/${collection}?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err: unknown) {
      setMessage({ text: err instanceof Error ? err.message : 'Delete error', type: 'error' });
    }
  };

  const renderField = (field: TemplateFieldConfig) => {
    const val = formState[field.key];
    switch (field.type) {
      case 'text':
      case 'url':
        return (
          <div key={field.key}>
            <FieldLabel label={field.label} required={field.required} helper={field.helper} />
            <input
              type={field.type === 'url' ? 'url' : 'text'}
              value={val || ''}
              onChange={(e) => updateField(field, e.target.value)}
              placeholder={field.placeholder || ''}
              className="ds-input"
            />
          </div>
        );
      case 'slug':
        return (
          <div key={field.key}>
            <FieldLabel label={field.label} required={field.required} helper={field.helper || 'Auto-generated if blank'} />
            <input
              type="text"
              value={val || ''}
              onChange={(e) => {
                setSlugEdited(true);
                updateField(field, e.target.value);
              }}
              placeholder="auto-generated-slug"
              className="ds-input font-mono"
            />
          </div>
        );
      case 'number':
        return (
          <div key={field.key}>
            <FieldLabel label={field.label} required={field.required} helper={field.helper} />
            <input
              type="number"
              value={val ?? ''}
              onChange={(e) => updateField(field, e.target.value)}
              placeholder={field.placeholder || 'Optional number'}
              className="ds-input"
            />
          </div>
        );
      case 'textarea':
        return (
          <div key={field.key}>
            <FieldLabel label={field.label} required={field.required} helper={field.helper} />
            <textarea
              rows={3}
              value={val || ''}
              onChange={(e) => updateField(field, e.target.value)}
              placeholder={field.placeholder || ''}
              className="ds-textarea"
            />
          </div>
        );
      case 'select':
        return (
          <div key={field.key}>
            <FieldLabel label={field.label} required={field.required} helper={field.helper} />
            <Select
              value={val || ''}
              onChange={(e) => updateField(field, e.target.value)}
            >
              {(field.options || []).map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
        );
      case 'checkbox':
        return (
          <label
            key={field.key}
            className="flex items-center gap-2.5 p-3 rounded-xl border border-theme-border bg-theme-bg/50 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={Boolean(val)}
              onChange={(e) => updateField(field, e.target.checked)}
              className="h-4 w-4 rounded accent-brand-primary"
            />
            <span className="text-sm font-medium text-theme-heading">{field.label}</span>
          </label>
        );
      case 'image':
      case 'file':
        return (
          <MediaUploadField
            key={field.key}
            label={field.label}
            value={val || ''}
            onChange={(url) => updateField(field, url)}
            bucket={field.bucket || 'public-assets'}
            folder={field.folder || collection}
            accept={field.type === 'file' ? '.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp' : 'image/*'}
          />
        );
      case 'stringList':
        return (
          <StringListInput
            key={field.key}
            label={field.label}
            items={Array.isArray(val) ? val : []}
            onChange={(arr) => updateField(field, arr)}
            placeholder={field.placeholder}
          />
        );
    }
  };

  const primaryFields = cfg.fields.filter((f) => (f.group || 'primary') === 'primary');
  const detailFields = cfg.fields.filter((f) => f.group === 'details');
  const mediaFields = cfg.fields.filter((f) => f.group === 'media');

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-theme-border">
        <div>
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-brand-secondary">
            {cfg.eyebrow}
          </span>
          <h1 className="text-2xl font-bold font-heading text-theme-heading tracking-tight mt-0.5">
            {cfg.title} ({items.length})
          </h1>
          <p className="text-xs text-theme-muted mt-1">{cfg.subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={cfg.publicRoute}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs text-theme-muted hover:text-theme-heading px-3 py-2 rounded-lg border border-theme-border bg-theme-surface"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Public Page
          </a>
          <Button onClick={openCreate} className="gap-2 text-xs">
            <Plus className="h-4 w-4" />
            <span>{cfg.addButtonLabel}</span>
          </Button>
        </div>
      </div>

      <StatusAlert message={message} />

      {/* Editor Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07152B]/75 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-theme-border bg-theme-surface shadow-md flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-theme-border">
              <div>
                <h2 className="text-lg font-bold font-heading text-theme-heading">
                  {editingItem._isNew ? cfg.addButtonLabel : `Edit ${formState[cfg.primaryKey] || 'Item'}`}
                </h2>
                <p className="text-[11px] text-theme-muted">
                  Only required fields marked * are mandatory. Empty fields stay hidden publicly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-theme-muted hover:text-theme-heading"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <CollapsibleGroup title="Core Information" defaultOpen>
                <div className="space-y-4">{primaryFields.map(renderField)}</div>
              </CollapsibleGroup>

              {detailFields.length > 0 && (
                <CollapsibleGroup
                  title="Optional Details & Lists"
                  description="Leave blank anything not applicable."
                  defaultOpen={detailFields.some((f) => Boolean(formState[f.key]?.length))}
                >
                  <div className="space-y-4">{detailFields.map(renderField)}</div>
                </CollapsibleGroup>
              )}

              {mediaFields.length > 0 && (
                <CollapsibleGroup
                  title="Media, Links & Display Options"
                  defaultOpen={mediaFields.some((f) => Boolean(formState[f.key]))}
                >
                  <div className="space-y-4">{mediaFields.map(renderField)}</div>
                </CollapsibleGroup>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-theme-border bg-theme-bg/50 rounded-b-2xl">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewItem(formState)}
                className="gap-1.5"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview
              </Button>

              <div className="flex items-center gap-2">
                {!editingItem._isNew && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loading}
                    onClick={() => handleSave('archived')}
                    className="gap-1.5"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={() => handleSave('draft')}
                  className="gap-1.5"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={loading}
                  onClick={() => handleSave('published')}
                  className="gap-1.5"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {loading ? 'Saving...' : 'Publish'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#07152B]/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-theme-border bg-theme-surface p-6 space-y-4 shadow-md max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-theme-border pb-3">
              <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-theme-link">
                Public Render Preview (Empty fields hidden)
              </span>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="text-theme-muted hover:text-theme-heading"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              {(previewItem.image_url || previewItem.logo_url || previewItem.avatar_url) && (
                <img
                  src={previewItem.image_url || previewItem.logo_url || previewItem.avatar_url}
                  alt={previewItem[cfg.primaryKey] || ''}
                  className="w-full max-h-48 object-contain rounded-lg bg-theme-bg p-2"
                />
              )}
              {cfg.secondaryKey && previewItem[cfg.secondaryKey] && (
                <span className="inline-block px-2 py-0.5 rounded text-[11px] font-mono bg-theme-link/10 text-theme-link">
                  {previewItem[cfg.secondaryKey]}
                </span>
              )}
              <h3 className="text-lg font-bold font-heading text-theme-heading">
                {previewItem[cfg.primaryKey] || 'Untitled'}
              </h3>
              {(previewItem.summary || previewItem.description || previewItem.quote || previewItem.answer) && (
                <p className="text-sm text-theme-body whitespace-pre-line">
                  {previewItem.summary || previewItem.description || previewItem.quote || previewItem.answer}
                </p>
              )}
              {cfg.fields
                .filter((f) => f.type === 'stringList' && Array.isArray(previewItem[f.key]) && previewItem[f.key].length > 0)
                .map((f) => (
                  <div key={f.key} className="pt-2">
                    <span className="text-[11px] font-mono uppercase text-theme-muted block mb-1">{f.label}</span>
                    <ul className="list-disc pl-5 text-xs text-theme-body space-y-1">
                      {previewItem[f.key].map((v: string, idx: number) => (
                        <li key={idx}>{v}</li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* Records List */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-theme-border bg-theme-surface p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-theme-heading">{cfg.emptyHeadline}</p>
          <p className="text-xs text-theme-muted max-w-md mx-auto">{cfg.emptyDescription}</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-theme-border bg-theme-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-theme-bg/60 border-b border-theme-border text-theme-muted uppercase font-mono tracking-wider text-[10px]">
                <tr>
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Category / Metadata</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-theme-border/60">
                {items.map((item) => {
                  const status: ContentStatus =
                    item.status || (item.is_published || item.is_active ? 'published' : 'draft');
                  return (
                    <tr key={item.id} className="hover:bg-theme-bg/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-sm text-theme-heading block">
                          {item[cfg.primaryKey]}
                        </span>
                        {item.slug && (
                          <span className="text-[11px] font-mono text-theme-muted">/{item.slug}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-theme-muted">
                        {(cfg.secondaryKey && item[cfg.secondaryKey]) || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        {status === 'published' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                            <CheckCircle2 className="h-3 w-3" /> Published
                          </span>
                        ) : status === 'archived' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-500/10 text-zinc-400 border border-zinc-500/20">
                            <Archive className="h-3 w-3" /> Archived
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                            <EyeOff className="h-3 w-3" /> Draft
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-theme-muted">#{item.display_order ?? 0}</td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEdit(item)}
                            className="h-7 px-2.5 text-xs gap-1"
                          >
                            <Edit3 className="h-3 w-3" />
                            Edit
                          </Button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
