import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises'
const directory = new URL('../supabase/migrations/', import.meta.url)
const files = (await readdir(directory))
  .filter((file) => file.endsWith('.sql'))
  .sort()
if (
  files.length !== 35 ||
  files[7] !== '20261214080000_study_paths.sql' ||
  files[8] !== '20261215090000_sample_library.sql' ||
  files[9] !== '20261215100000_audio_practice.sql' ||
  files[10] !== '20261215110000_listening_photos.sql' ||
  files[11] !== '20261215120000_quick_quiz_authoring.sql' ||
  files[12] !== '20261215130000_teacher_submission_review.sql' ||
  files[13] !== '20261215140000_assignment_feedback.sql' ||
  files[14] !== '20261216000000_student_notifications.sql' ||
  files[15] !== '20261216010000_code_submissions.sql' ||
  files[16] !== '20261216020000_code_feedback.sql' ||
  files[17] !== '20261216030000_code_feedback_notifications.sql' ||
  files[18] !== '20261216040000_code_submission_export.sql' ||
  files[19] !== '20261216050000_code_submission_filters.sql' ||
  files[20] !== '20261216060000_code_submission_sort.sql' ||
  files[21] !== '20261216070000_code_submission_stats.sql' ||
  files[22] !== '20261216080000_accent_insensitive_quiz_search.sql' ||
  files[23] !== '20261216090000_live_quiz.sql' ||
  files[24] !== '20261216100000_flashcards.sql' ||
  files[25] !== '20261216110000_learning_library.sql' ||
  files[26] !== '20261216120000_structured_questions_and_samples.sql' ||
  files[27] !== '20261216130000_author_media.sql' ||
  files[28] !== '20261216140000_live_quiz_latency.sql' ||
  files[29] !== '20261216150000_live_quiz_opening.sql' ||
  files[30] !== '20261216160000_live_answer_receipt.sql' ||
  files[31] !== '20261216170000_live_receipt_transport_window.sql' ||
  files[32] !== '20261216180000_live_quiz_ranking_delivery.sql' ||
  files[33] !== '20261216190000_live_quiz_round_settlement.sql' ||
  files[34] !== '20261216200000_live_quiz_submit_latency.sql'
)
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
const paths = await readFile(
  new URL('../supabase/study_paths.sql', import.meta.url),
  'utf8',
)
await mkdir(new URL('../artifacts/', import.meta.url), { recursive: true })
await writeFile(
  new URL('../artifacts/quizhub-study-paths.sql', import.meta.url),
  [
    'begin;',
    chunks[7],
    paths,
    `do $$ begin
      if (select count(*) from private.study_paths) <> 125
        or (select count(*) from private.study_path_topics) <> 1222
      then raise exception 'Unexpected study path inventory'; end if;
    end $$;`,
    "notify pgrst, 'reload schema';",
    'commit;',
    'select count(distinct subject_id) as subjects, count(distinct path_id) as paths, count(distinct topic_id) as topics, count(*) as links from private.study_paths join private.study_path_topics on path_id = id;',
    '',
  ].join('\n'),
)
await writeFile(
  new URL('../artifacts/hosted-bootstrap.sql', import.meta.url),
  [
    '-- QuizHub initial schema. Review and run manually on an approved EMPTY hosted project only.',
    guard,
    ...chunks,
    '-- Source: seed.sql',
    seed,
    paths,
    "notify pgrst, 'reload schema';",
    'commit;',
    '',
  ].join('\n\n'),
)
console.log(
  `Created artifacts/hosted-bootstrap.sql (${files.length} migrations + taxonomy) and quizhub-study-paths.sql (upgrade from 7). No database connection was made.`,
)
