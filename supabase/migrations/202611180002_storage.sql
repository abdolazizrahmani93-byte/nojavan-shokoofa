-- =====================================================================
-- نوجوان شکوفا — فضای فایل (کتابخانه و فیش واریزی)
-- هر فایل با نام برابر شناسه‌اش (f_...) در باکت خصوصی «files» ذخیره می‌شود.
-- خواندن: صاحب فایل یا هر کسی که رکورد ارجاع‌دهنده (منبع کتابخانه / شهریه) را می‌بیند.
-- بارگذاری: فقط صاحب شناسه‌ای که قبلاً با app_register_file ثبت شده است.
-- ویرایش و حذف از مرورگر ممکن نیست.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 26214400)
on conflict (id) do nothing;

drop policy if exists "app files read" on storage.objects;
drop policy if exists "app files upload" on storage.objects;

create policy "app files read" on storage.objects for select to authenticated
  using (bucket_id = 'files' and public.app_can_read_file(name));

create policy "app files upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and public.app_can_upload_file(name));
