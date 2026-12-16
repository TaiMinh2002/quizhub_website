-- Existing installations only. Run after seed.sql in the same transaction.
-- Deactivate only subjects and categories from the former expanded seed.
-- Their topics inherit visibility through RLS. Existing references stay valid.
with retired_subjects as (
  update public.subjects set is_active = false
  where is_active and slug in (
    'tieng-phap', 'tieng-duc', 'tieng-nga', 'tieng-tay-ban-nha',
    'java', 'javascript', 'tin-hoc', 'python', 'cpp', 'co-so-du-lieu',
    'cau-truc-du-lieu-va-giai-thuat', 'lap-trinh-web',
    'khoa-hoc-tu-nhien', 'cong-nghe', 'khoa-hoc',
    'tieng-viet', 'giao-duc-cong-dan', 'giao-duc-kinh-te-va-phap-luat',
    'lich-su-va-dia-ly', 'dao-duc',
    'kinh-te-hoc', 'quan-tri-kinh-doanh', 'ke-toan', 'tai-chinh', 'marketing',
    'am-nhac', 'my-thuat', 'giao-duc-the-chat', 'nhiep-anh', 'thiet-ke-do-hoa',
    'ky-nang-giao-tiep', 'lam-viec-nhom', 'phuong-phap-hoc-tap', 'huong-nghiep',
    'kien-thuc-tong-hop', 'tu-duy-logic', 'iq', 'danh-gia-nang-luc', 'tu-nhien-va-xa-hoi'
  )
  returning id, slug
), retired_categories as (
  update public.categories set is_active = false
  where is_active and slug in (
    'cong-nghe-thong-tin', 'kinh-te-va-kinh-doanh', 'nghe-thuat-va-the-thao',
    'ky-nang-song', 'tong-hop-va-tu-duy'
  )
  returning id, slug
)
insert into private.audit_logs(action, target_type, target_id, metadata)
select 'deactivate_taxonomy', kind, id,
       jsonb_build_object('slug', slug, 'source', 'retire-expanded-catalog')
from (
  select 'subject' as kind, id, slug from retired_subjects
  union all
  select 'category', id, slug from retired_categories
) retired;

update public.categories
set description = 'Ngữ văn, lịch sử, địa lý và triết học.'
where slug = 'khoa-hoc-xa-hoi' and description = 'Lịch sử và địa lý.';
