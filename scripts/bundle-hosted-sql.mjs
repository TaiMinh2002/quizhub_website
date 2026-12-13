import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises'
const directory = new URL('../supabase/migrations/', import.meta.url)
const files = (await readdir(directory))
  .filter((file) => file.endsWith('.sql'))
  .sort()
if (files.length !== 7)
  throw new Error(
    'Review the migration inventory before generating the initial hosted schema.',
  )
const chunks = await Promise.all(
  files.map(
    async (file) =>
      `-- Source: ${file}\n${await readFile(new URL(file, directory), 'utf8')}`,
  ),
)
const guard = `begin;
do $$ begin
 if to_regclass('public.profiles') is not null or exists(select 1 from auth.users) then
  raise exception 'Use an empty project; create Auth users after installing the QuizHub schema';
 end if;
end $$;`
const seed = await readFile(
  new URL('../supabase/seed.sql', import.meta.url),
  'utf8',
)
await mkdir(new URL('../artifacts/', import.meta.url), { recursive: true })
await writeFile(
  new URL('../artifacts/hosted-bootstrap.sql', import.meta.url),
  [
    '-- QuizHub initial schema. Review and run manually on an approved EMPTY hosted project only.',
    guard,
    ...chunks,
    '-- Source: seed.sql',
    seed,
    "notify pgrst, 'reload schema';",
    'commit;',
    '',
  ].join('\n\n'),
)
console.log(
  'Created artifacts/hosted-bootstrap.sql (7 migrations + taxonomy, one transaction). No database connection was made.',
)
