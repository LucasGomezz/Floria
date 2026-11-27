-- =============================================================================
-- Floria · Storage
--   media:            público. Rutas "<florist_id>/<carpeta>/<archivo>" (logos, flores, ramos)
--   payment-receipts: privado. Rutas "<florist_id>/<order_id>/<archivo>".
--                     El cliente sube con una URL firmada generada por el servidor.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media', 'media', true, 5 * 1024 * 1024,
   array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/svg+xml']),
  ('payment-receipts', 'payment-receipts', false, 8 * 1024 * 1024,
   array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
on conflict (id) do nothing;

-- media: lectura pública (bucket público); escritura solo miembros de esa florería
create policy "media: miembros suben" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (select private.is_member(private.try_uuid((storage.foldername(name))[1])))
  );
create policy "media: miembros actualizan" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'media'
    and (select private.is_member(private.try_uuid((storage.foldername(name))[1])))
  );
create policy "media: miembros borran" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'media'
    and (select private.is_member(private.try_uuid((storage.foldername(name))[1])))
  );

-- comprobantes: solo los miembros de la florería pueden verlos
create policy "receipts: miembros leen" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-receipts'
    and (select private.is_member(private.try_uuid((storage.foldername(name))[1])))
  );
