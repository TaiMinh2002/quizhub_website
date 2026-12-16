export const headers = [
  'type',
  'topic_slug',
  'difficulty',
  'points',
  'question',
  ...'abcdefgh'.split('').map((c) => `option_${c}`),
  'correct_answer',
  'explanation',
  'case_sensitive',
]
export const MAX_FILE = 2 * 1024 * 1024
