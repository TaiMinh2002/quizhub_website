// Embedded PostgreSQL checks. Supabase Auth/PostgREST and concurrency still need Docker.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('Phase 1 migrations, profiles, grants, RPC authorization and taxonomy', async () => {
  const db = new PGlite()
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key,raw_user_meta_data jsonb default '{}');
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth,public to anon,authenticated;
 grant execute on function auth.uid() to anon,authenticated;`)
    for (const file of [
      '20261211000000_private_boundary.sql',
      '20261211010000_profiles_taxonomy.sql',
    ])
      await db.exec(
        await readFile(
          new URL(`../../supabase/migrations/${file}`, import.meta.url),
          'utf8',
        ),
      )
    const seed = await readFile(
      new URL('../../supabase/seed.sql', import.meta.url),
      'utf8',
    )
    await db.exec(seed)
    const original = (
      await db.query(
        "update public.subjects set name='Toán', description='Tùy chỉnh' where slug='toan-hoc' returning *",
      )
    ).rows[0]
    await db.exec(seed)
    assert.deepEqual(
      (await db.query("select * from public.subjects where slug='toan-hoc'"))
        .rows,
      [original],
    )
    const admin = '00000000-0000-4000-8000-000000000001'
    const member = '00000000-0000-4000-8000-000000000002'
    const other = '00000000-0000-4000-8000-000000000003'
    for (const id of [admin, member, other])
      await db.query(
        `insert into auth.users(id,raw_user_meta_data) values($1,'{"full_name":"Test user","role":"admin"}')`,
        [id],
      )
    assert.equal(
      (
        await db.query(
          'select count(*)::integer as count from public.categories',
        )
      ).rows[0].count,
      3,
    )
    assert.equal(
      (await db.query('select role from public.profiles where id=$1', [member]))
        .rows[0].role,
      'member',
    )
    // Simulate an upgrade from the larger catalog, including a retired subject
    // within a category that remains visible.
    await db.exec(`
      insert into public.categories(name,slug) values ('Tin học','cong-nghe-thong-tin');
      insert into public.subjects(category_id,name,slug)
        select id,'Tiếng Đức','tieng-duc' from public.categories where slug='ngoai-ngu';
      insert into public.topics(subject_id,name,slug)
        select id,'Ngữ pháp','ngu-phap' from public.subjects where slug='tieng-duc';
    `)
    const retire = await readFile(
      new URL('../../supabase/retire-expanded-catalog.sql', import.meta.url),
      'utf8',
    )
    await db.exec(retire)
    await db.exec(retire)
    assert.equal(
      (
        await db.query(
          "select id from private.audit_logs where action='deactivate_taxonomy'",
        )
      ).rows.length,
      2,
    )
    assert.equal(
      (
        await db.query(
          "select is_active from public.subjects where slug='tieng-duc'",
        )
      ).rows[0].is_active,
      false,
    )
    await db.query("update public.profiles set role='admin' where id=$1", [
      admin,
    ])
    async function identity(role, id = '') {
      await db.exec('reset role')
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        id,
      ])
      await db.exec(`set role ${role}`)
    }
    async function denied(
      sql,
      params,
      pattern = /permission denied|FORBIDDEN|ACCOUNT_SUSPENDED/,
    ) {
      await assert.rejects(db.query(sql, params), pattern)
    }
    await identity('anon')
    assert.equal(
      (await db.query('select id from public.topics')).rows.length,
      36,
    )
    const catalog = (
      await db.query(`select c.slug as category, s.slug as subject,
       count(t.id)::integer as topics
       from public.categories c
       left join public.subjects s on s.category_id=c.id
       left join public.topics t on t.subject_id=s.id
       group by c.slug,s.slug`)
    ).rows
    assert.equal(new Set(catalog.map((item) => item.category)).size, 3)
    assert.equal(catalog.length, 12)
    for (const item of catalog) assert.equal(item.topics, 3, item.subject)
    for (const [category, subjects] of Object.entries({
      'ngoai-ngu': ['tieng-anh', 'tieng-trung', 'tieng-nhat', 'tieng-han'],
      'khoa-hoc-tu-nhien': ['toan-hoc', 'vat-ly', 'hoa-hoc', 'sinh-hoc'],
      'khoa-hoc-xa-hoi': ['ngu-van', 'lich-su', 'dia-ly', 'triet-hoc'],
    })) {
      for (const subject of subjects)
        assert.equal(
          catalog.find((item) => item.subject === subject)?.category,
          category,
          subject,
        )
    }
    await denied('select * from public.profiles')
    await denied('select public.get_my_profile()')
    await denied('select * from private.audit_logs')
    await identity('authenticated', member)
    assert.equal(
      (await db.query('select * from public.profiles')).rows.length,
      1,
    )
    assert.equal(
      (await db.query('select * from public.profiles where id=$1', [other]))
        .rows.length,
      0,
    )
    await denied("update public.profiles set role='admin'")
    await denied(
      "insert into public.categories(name,slug) values('Invalid','invalid')",
    )
    await denied('select public.admin_list_users()')
    await denied("select public.admin_set_user_role($1,'admin')", [member])
    await denied('select private.require_active()')
    await db.query("select public.update_my_profile('Tên mới',true)")
    assert.equal(
      (await db.query('select display_name from public.get_my_profile()'))
        .rows[0].display_name,
      'Tên mới',
    )
    await identity('authenticated', admin)
    await denied(
      "select public.admin_set_user_role($1,'member')",
      [admin],
      /SELF_ACCESS_CHANGE/,
    )
    await denied(
      "select public.admin_set_user_status($1,'suspended')",
      [admin],
      /SELF_ACCESS_CHANGE/,
    )
    const category = (
      await db.query(
        `select public.admin_save_category(null,'{"name":"Danh mục mới","slug":"danh-muc-moi","is_active":true}') as id`,
      )
    ).rows[0].id
    const subject = (
      await db.query(`select public.admin_save_subject(null,$1::jsonb) as id`, [
        JSON.stringify({
          category_id: category,
          name: 'Môn mới',
          slug: 'mon-moi',
          is_active: true,
        }),
      ])
    ).rows[0].id
    const topic = (
      await db.query('select public.admin_save_topic(null,$1::jsonb) as id', [
        JSON.stringify({
          subject_id: subject,
          name: 'Chủ đề mới',
          slug: 'chu-de-moi',
          is_active: true,
        }),
      ])
    ).rows[0].id
    await denied(
      'select public.admin_save_topic($1,$2::jsonb)',
      [
        topic,
        JSON.stringify({
          subject_id: subject,
          parent_id: topic,
          name: 'Chủ đề mới',
          slug: 'chu-de-moi',
          is_active: true,
        }),
      ],
      /TOPIC_CYCLE/,
    )
    await denied(
      'select public.admin_save_category(null,$1::jsonb)',
      [
        JSON.stringify({
          name: 'Sai',
          slug: 'sai',
          role: 'admin',
          is_active: true,
        }),
      ],
      /VALIDATION_ERROR/,
    )
    await db.query("select public.admin_set_user_status($1,'suspended')", [
      member,
    ])
    assert.ok(
      (await db.query('select * from public.list_audit_logs()')).rows.length >=
        4,
    )
    await identity('authenticated', member)
    await denied("select public.update_my_profile('Blocked',false)")
    // A stale JWT identifying an admin must not bypass DB status checks.
    await identity('authenticated', admin)
    await db.query("select public.admin_set_user_role($1,'admin')", [other])
    await db.query("select public.admin_set_user_status($1,'suspended')", [
      other,
    ])
    await identity('authenticated', other)
    await denied('select public.admin_list_users()')
    await identity('anon')
    assert.equal(
      (await db.query('select * from public.subjects where id=$1', [subject]))
        .rows.length,
      1,
    )
    assert.equal(
      (await db.query('select * from public.topics where id=$1', [topic])).rows
        .length,
      1,
    )
    await identity('authenticated', admin)
    await db.query('select public.admin_save_category($1,$2::jsonb)', [
      category,
      JSON.stringify({
        name: 'Danh mục mới',
        slug: 'danh-muc-moi',
        is_active: false,
      }),
    ])
    await identity('anon')
    assert.equal(
      (await db.query('select * from public.subjects where id=$1', [subject]))
        .rows.length,
      0,
    )
    assert.equal(
      (await db.query('select * from public.topics where id=$1', [topic])).rows
        .length,
      0,
    )
  } finally {
    await db.close()
  }
})
