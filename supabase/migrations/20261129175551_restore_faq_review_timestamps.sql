-- Restore the previous review timestamps: this capitalization-only correction
-- was not a functional revalidation of the user journeys.
UPDATE public.fkt_support_faq
SET reviewed_at = '2026-11-28 22:47:44.587327+00'
WHERE id IN (
  'fe98625b-21ce-40e6-85f1-54572af8622c',
  'cc635cbc-9dcd-4327-9e32-e4b8e5385b72',
  '2cc411ea-643c-4846-9318-a2f8ef877f0f',
  '9e588679-f672-4233-b7da-7a89dd7461c8',
  'dc17a644-d598-49f5-b353-cad11dd98367',
  '773ec23f-7672-4d68-bb26-28f0b1cfae91',
  'f30f06da-bd5d-4cd7-9f1f-1d17808c78d1',
  '16d0e0f6-8bb0-4b42-bee0-e5bd2227a3ab',
  'a9ebd61e-ad3c-4257-9c86-aa2cfd753152',
  'f232f9b6-f260-4835-8f36-bce12f95934d',
  '4bdc9764-7897-4cb8-8aa7-e96630d7a744',
  '9882ea52-646b-4186-8331-65b9d8b19c62',
  'ba738e85-e899-405e-bb13-f1fcb33b90ff'
);