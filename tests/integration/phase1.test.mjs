// Local Supabase only. No fallback to hosted projects or production.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import { readLocalTestConfig } from '../../scripts/local-test-config.mjs'
test('Supabase Phase 1: JWT isolation, admin rights, suspension and concurrent admin changes', async () => {
  const { url, key, serviceKey, dbUrl } = readLocalTestConfig()
  const options = {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }
  const root = createClient(url, serviceKey, options)
  const connection = new pg.Client({ connectionString: dbUrl })
  const ids = []
  const password = `Local-${randomUUID()}!`
  async function account(role = 'member') {
    const email = `phase1-${randomUUID()}@example.test`
    const { data, error } = await root.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role: 'admin', full_name: 'Local test user' },
    })
    assert.ifError(error)
    ids.push(data.user.id)
    if (role === 'admin')
      await connection.query(
        "update public.profiles set role='admin' where id=$1",
        [data.user.id],
      )
    const client = createClient(url, key, options)
    const signed = await client.auth.signInWithPassword({ email, password })
    assert.ifError(signed.error)
    return { id: data.user.id, client }
  }
  async function ok(client, name, params) {
    const result = await client.rpc(name, params)
    assert.ifError(result.error)
    return result.data
  }
  async function denied(promise) {
    const result = await promise
    assert.ok(result.error, 'Expected access denial')
  }
  try {
    await connection.connect()
    const member = await account(),
      other = await account(),
      adminA = await account('admin'),
      adminB = await account('admin')
    const anon = createClient(url, key, options)
    await denied(anon.rpc('get_my_profile'))
    const mine = await ok(member.client, 'get_my_profile')
    assert.equal(mine.role, 'member')
    const rows = await member.client.from('profiles').select('id')
    assert.ifError(rows.error)
    assert.deepEqual(rows.data, [{ id: member.id }])
    await denied(
      member.client
        .from('profiles')
        .update({ role: 'admin' })
        .eq('id', member.id),
    )
    await denied(
      member.client.rpc('admin_set_user_role', {
        p_user_id: member.id,
        p_role: 'admin',
      }),
    )
    await denied(
      member.client
        .from('categories')
        .insert({ name: 'Forbidden', slug: `forbidden-${randomUUID()}` }),
    )
    const slug = `local-test-${randomUUID()}`
    const category = await ok(adminA.client, 'admin_save_category', {
      p_id: null,
      p_data: { name: 'Local test category', slug, is_active: true },
    })
    const visible = await anon
      .from('categories')
      .select('id')
      .eq('id', category)
    assert.ifError(visible.error)
    assert.equal(visible.data.length, 1)
    await ok(adminA.client, 'admin_set_user_status', {
      p_user_id: other.id,
      p_status: 'suspended',
    })
    await denied(
      other.client.rpc('update_my_profile', {
        p_display_name: 'Blocked change',
        p_leaderboard_opt_in: false,
      }),
    )
    const race = await Promise.all([
      adminA.client.rpc('admin_set_user_status', {
        p_user_id: adminB.id,
        p_status: 'suspended',
      }),
      adminB.client.rpc('admin_set_user_status', {
        p_user_id: adminA.id,
        p_status: 'suspended',
      }),
    ])
    assert.equal(
      race.filter((result) => !result.error).length,
      1,
      'Only one concurrent admin suspension may commit',
    )
    assert.equal(
      (
        await connection.query(
          "select count(*)::integer as count from public.profiles where id=any($1::uuid[]) and role='admin' and status='active'",
          [[adminA.id, adminB.id]],
        )
      ).rows[0].count,
      1,
    )
    // Remove only the taxonomy row created by this isolated test; RPC intentionally offers no delete.
    await connection.query('delete from public.categories where id=$1', [
      category,
    ])
  } finally {
    for (const id of ids) await root.auth.admin.deleteUser(id)
    await connection.end()
  }
})
