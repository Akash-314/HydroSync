-- ============================================================================
-- MIGRATION: 20261224000002_update_company_contact_details.sql
-- Update Official HydroSync Innovations LLP Contact Details in site_settings
-- ============================================================================

INSERT INTO public.site_settings (key, value, description, updated_at)
VALUES (
  'contact',
  jsonb_build_object(
    'email', 'hydrosyncinnovations@zohomail.in',
    'phone', '+91 9151136420',
    'whatsapp', '+91 9151136420',
    'city', 'Allahabad',
    'state', 'Uttar Pradesh',
    'country', 'India',
    'address', 'Nature Villa Colony, Bandhawa Tahir Pur, Jhushi, Allahabad 211019, UP, India',
    'workingHours', 'Monday - Saturday: 9:00 AM - 6:30 PM IST'
  ),
  'Official HydroSync Innovations LLP contact & address details',
  NOW()
)
ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  updated_at = NOW();

INSERT INTO public.site_settings (key, value, description, updated_at)
VALUES (
  'contact_details',
  jsonb_build_object(
    'email', 'hydrosyncinnovations@zohomail.in',
    'phone', '+91 9151136420',
    'whatsapp', '+91 9151136420',
    'city', 'Allahabad',
    'address', 'Nature Villa Colony, Bandhawa Tahir Pur, Jhushi, Allahabad 211019, UP, India',
    'working_hours', 'Monday - Saturday: 9:00 AM - 6:30 PM IST'
  ),
  'Contact directory settings for public Contact page',
  NOW()
)
ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  updated_at = NOW();
