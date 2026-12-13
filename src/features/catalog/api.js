import { supabase } from '../../lib/supabase'
export async function getTaxonomy() {
  if (!supabase) throw new Error('CONFIG_REQUIRED')
  const results = await Promise.all([
    supabase
      .from('categories')
      .select('id,name,slug,description,icon_key')
      .order('sort_order')
      .order('id'),
    supabase
      .from('subjects')
      .select('id,category_id,name,slug,description')
      .order('sort_order')
      .order('id'),
    supabase
      .from('topics')
      .select('id,subject_id,parent_id,name,slug')
      .order('name')
      .order('id'),
  ])
  for (const result of results) if (result.error) throw result.error
  return {
    categories: results[0].data,
    subjects: results[1].data,
    topics: results[2].data,
  }
}
