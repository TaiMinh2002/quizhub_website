import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { withLocalSupabase } from '../helpers/local-supabase.mjs'

test('Local admin: user roles/status, self protection, taxonomy hierarchy and scoped audit', async () =>
  withLocalSupabase(async ({ account, rpc, sql, anon }) => {
    const admin = await account('admin'),
      member = await account(),
      moderator = await account('moderator')
    const suffix = randomUUID(),
      name = `Admin QA ${suffix}`
    const created = { categories: [], subjects: [], topics: [] }
    async function denied(client, method, params, code = 'FORBIDDEN') {
      const result = await client.rpc(method, params)
      assert.ok(result.error)
      assert.equal(result.error.message, code)
    }
    try {
      await rpc(member.client, 'update_my_profile', {
        p_display_name: name,
        p_leaderboard_opt_in: false,
      })
      const users = await rpc(admin.client, 'admin_list_users', {
        p_search: name,
      })
      assert.deepEqual(
        users.map((u) => u.id),
        [member.id],
      )
      await denied(member.client, 'admin_list_users', {})
      await denied(moderator.client, 'admin_get_taxonomy', {})
      await denied(moderator.client, 'list_audit_logs', {})
      await denied(member.client, 'get_platform_usage', {})
      for (const role of ['teacher', 'moderator', 'member']) {
        await rpc(admin.client, 'admin_set_user_role', {
          p_user_id: member.id,
          p_role: role,
        })
        assert.equal((await rpc(member.client, 'get_my_profile')).role, role)
      }
      await rpc(admin.client, 'admin_set_user_status', {
        p_user_id: member.id,
        p_status: 'suspended',
      })
      await denied(
        member.client,
        'update_my_profile',
        { p_display_name: name, p_leaderboard_opt_in: false },
        'ACCOUNT_SUSPENDED',
      )
      await rpc(admin.client, 'admin_set_user_status', {
        p_user_id: member.id,
        p_status: 'active',
      })
      await rpc(member.client, 'update_my_profile', {
        p_display_name: name,
        p_leaderboard_opt_in: false,
      })
      await denied(
        admin.client,
        'admin_set_user_role',
        { p_user_id: admin.id, p_role: 'member' },
        'SELF_ACCESS_CHANGE',
      )
      await denied(
        admin.client,
        'admin_set_user_status',
        { p_user_id: admin.id, p_status: 'suspended' },
        'SELF_ACCESS_CHANGE',
      )
      assert.equal((await rpc(admin.client, 'get_my_profile')).role, 'admin')
      const categoryData = {
        name: `Category ${suffix}`,
        slug: `qa-category-${suffix}`,
        is_active: true,
      }
      const category = await rpc(admin.client, 'admin_save_category', {
        p_id: null,
        p_data: categoryData,
      })
      created.categories.push(category)
      await denied(
        admin.client,
        'admin_save_category',
        { p_id: null, p_data: categoryData },
        'SLUG_ALREADY_EXISTS',
      )
      const subjectData = {
        name: `Subject ${suffix}`,
        slug: `qa-subject-${suffix}`,
        is_active: true,
        category_id: category,
      }
      const subject = await rpc(admin.client, 'admin_save_subject', {
        p_id: null,
        p_data: subjectData,
      })
      created.subjects.push(subject)
      const topicData = {
        name: `Topic ${suffix}`,
        slug: `qa-topic-${suffix}`,
        is_active: true,
        subject_id: subject,
        parent_id: null,
      }
      const topic = await rpc(admin.client, 'admin_save_topic', {
        p_id: null,
        p_data: topicData,
      })
      created.topics.push(topic)
      await denied(
        admin.client,
        'admin_save_topic',
        { p_id: topic, p_data: { ...topicData, parent_id: topic } },
        'TOPIC_CYCLE',
      )
      const publicBefore = await anon
        .from('categories')
        .select('id')
        .eq('id', category)
      assert.ifError(publicBefore.error)
      assert.equal(publicBefore.data.length, 1)
      await rpc(admin.client, 'admin_save_topic', {
        p_id: topic,
        p_data: { ...topicData, is_active: false },
      })
      await rpc(admin.client, 'admin_save_subject', {
        p_id: subject,
        p_data: { ...subjectData, is_active: false },
      })
      await rpc(admin.client, 'admin_save_category', {
        p_id: category,
        p_data: { ...categoryData, name: `Edited ${suffix}`, is_active: false },
      })
      const publicAfter = await anon
        .from('categories')
        .select('id')
        .eq('id', category)
      assert.ifError(publicAfter.error)
      assert.equal(publicAfter.data.length, 0)
      const taxonomy = await rpc(admin.client, 'admin_get_taxonomy')
      assert.equal(
        taxonomy.categories.find((c) => c.id === category).is_active,
        false,
      )
      assert.equal(
        taxonomy.subjects.find((s) => s.id === subject).is_active,
        false,
      )
      assert.equal(taxonomy.topics.find((t) => t.id === topic).is_active, false)
      const log = await rpc(admin.client, 'list_audit_logs', { p_limit: 25 })
      for (const [action, minimum] of [
        ['set_user_role', 3],
        ['set_user_status', 2],
      ])
        assert.ok(
          log.filter(
            (entry) =>
              entry.target_id === member.id &&
              entry.actor_id === admin.id &&
              entry.action === action,
          ).length >= minimum,
        )
      for (const id of [category, subject, topic])
        assert.ok(
          log.some(
            (entry) =>
              entry.target_id === id &&
              entry.actor_id === admin.id &&
              entry.action === 'save_taxonomy',
          ),
        )
      const usage = await rpc(admin.client, 'get_platform_usage')
      assert.ok(usage.database_bytes > 0)
      assert.equal(usage.limits.versions_per_quiz, 100)
    } finally {
      // Only UUIDs allocated by this test, children first. Never reset an inhabited local DB.
      for (const table of ['topics', 'subjects', 'categories'])
        if (created[table].length)
          await sql.query(
            `delete from public.${table} where id=any($1::uuid[])`,
            [created[table]],
          )
    }
  }))
