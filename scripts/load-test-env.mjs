// Node-only test tooling. Existing shell env takes precedence over this ignored file.
import { loadEnvFile } from 'node:process'

try {
  loadEnvFile('.env.test.local')
} catch (error) {
  if (error.code !== 'ENOENT')
    throw new Error(
      'BLOCKED: unable to read .env.test.local; check its syntax and permissions.',
    )
}
