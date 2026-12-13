import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import pg from 'pg'
import { readLocalTestConfig } from '../../scripts/local-test-config.mjs'

const fixture = {
  TEST_SUPABASE_URL: 'http://127.0.0.1:54321',
  TEST_SUPABASE_PUBLISHABLE_KEY: 'fixture-public',
  TEST_SUPABASE_SERVICE_ROLE_KEY: 'fixture-private-do-not-log',
  TEST_DATABASE_URL:
    'postgresql://postgres:fixture-password@127.0.0.1:54322/postgres',
}

test('accepts explicit localhost, IPv4 and IPv6 origins/database connections', () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    const config = readLocalTestConfig({
      ...fixture,
      TEST_SUPABASE_URL: `http://${host}:54321/`,
      TEST_DATABASE_URL: `postgres://postgres:p%40ss@${host}:54322/postgres`,
    })
    assert.equal(config.key, fixture.TEST_SUPABASE_PUBLISHABLE_KEY)
    assert.equal(config.serviceKey, fixture.TEST_SUPABASE_SERVICE_ROLE_KEY)
    assert.equal(
      new pg.Client({ connectionString: config.dbUrl }).host,
      host.replace(/[\[\]]/g, ''),
    )
  }
})

test('rejects remote destinations and protocol/path/credential ambiguity before clients exist', () => {
  for (const [name, values] of [
    [
      'TEST_SUPABASE_URL',
      [
        'https://example.invalid',
        'http://localhost.example.invalid',
        'ftp://localhost',
        'http://u:fixture-password@localhost',
        'http://localhost/path',
        'http://localhost?redirect=remote',
        'http://localhost#fragment',
        'not-a-url-fixture-password',
      ],
    ],
    [
      'TEST_DATABASE_URL',
      [
        'postgresql://postgres:fixture-password@example.invalid/db',
        'http://postgres:fixture-password@localhost/db',
        'postgresql://postgres:fixture-password@localhost/db?host=example.invalid',
        'postgresql://postgres:fixture-password@localhost/db?%68ost=example.invalid',
        'postgresql://postgres:fixture-password@localhost/db?sslcert=/private/file',
        'postgresql://postgres:fixture-password@localhost/db#fragment',
        'postgresql://localhost/db',
        'postgresql://postgres@localhost/',
        'postgresql://postgres@%6cocalhost/db',
      ],
    ],
  ]) {
    for (const value of values)
      assert.throws(
        () => readLocalTestConfig({ ...fixture, [name]: value }),
        (error) => {
          assert.match(error.message, /BLOCKED:/)
          assert.ok(!error.message.includes('fixture-password'))
          assert.ok(!error.message.includes('fixture-private-do-not-log'))
          assert.equal(error.cause, undefined)
          return true
        },
      )
  }
})

test('demonstrates pg query host override that the guard prevents', () => {
  const dbUrl = `${fixture.TEST_DATABASE_URL}?host=example.invalid`
  assert.equal(new URL(dbUrl).hostname, '127.0.0.1')
  assert.equal(
    new pg.Client({ connectionString: dbUrl }).host,
    'example.invalid',
  )
  assert.throws(
    () => readLocalTestConfig({ ...fixture, TEST_DATABASE_URL: dbUrl }),
    /BLOCKED:/,
  )
})

test('missing config reports variable names without printing any values', () => {
  for (const name of Object.keys(fixture))
    assert.throws(
      () => readLocalTestConfig({ ...fixture, [name]: '  ' }),
      (error) => {
        assert.ok(error.message.includes(name))
        assert.ok(!error.message.includes('fixture-private-do-not-log'))
        assert.ok(!error.message.includes('fixture-password'))
        return true
      },
    )
})

test('ignored env file is optional and shell values take precedence', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'quizhub-test-env-'))
  const loader = new URL('../../scripts/load-test-env.mjs', import.meta.url)
    .href
  const env = { ...process.env, QUIZHUB_CONFIG_TEST: 'shell' }
  delete env.QUIZHUB_CONFIG_FILE_ONLY
  const args = [
    '--import',
    loader,
    '--input-type=module',
    '-e',
    'console.log(process.env.QUIZHUB_CONFIG_TEST, process.env.QUIZHUB_CONFIG_FILE_ONLY ?? "missing")',
  ]
  try {
    const missing = spawnSync(process.execPath, args, {
      cwd,
      env,
      encoding: 'utf8',
    })
    assert.equal(missing.status, 0)
    assert.equal(missing.stdout.trim(), 'shell missing')
    await writeFile(
      join(cwd, '.env.test.local'),
      'QUIZHUB_CONFIG_TEST=file\nQUIZHUB_CONFIG_FILE_ONLY=loaded\n',
    )
    const loaded = spawnSync(process.execPath, args, {
      cwd,
      env,
      encoding: 'utf8',
    })
    assert.equal(loaded.status, 0)
    assert.equal(loaded.stdout.trim(), 'shell loaded')
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})

test('hosted checker refuses localhost and secrets before connecting, without logging credentials', () => {
  for (const [url, key, message] of [
    ['http://127.0.0.1:54321', 'sb_publishable_fixture', /hosted HTTPS/],
    ['https://example.invalid', 'sb_secret_fixture-private-do-not-log', /publishable key/],
  ]) {
    const result = spawnSync(process.execPath,
      [new URL('../../scripts/check-hosted.mjs', import.meta.url).pathname], {
        env: { ...process.env, VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key },
        encoding: 'utf8', timeout: 10000,
      })
    assert.equal(result.status, 1)
    const output = result.stdout + result.stderr
    assert.match(output, message)
    assert.ok(!output.includes('fixture-private-do-not-log'))
    assert.ok(!output.includes(url))
  }
})
