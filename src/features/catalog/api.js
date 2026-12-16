import { useQuery } from '@tanstack/react-query'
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
  ])
  for (const result of results) if (result.error) throw result.error
  return {
    categories: results[0].data,
    subjects: results[1].data,
  }
}

export function useTopics(subjectId) {
  return useQuery({
    queryKey: ['taxonomy', 'topics', subjectId],
    enabled: Boolean(subjectId),
    queryFn: async () => {
      if (!supabase) throw new Error('CONFIG_REQUIRED')
      const { data, error } = await supabase
        .from('topics')
        .select('id,subject_id,parent_id,name,slug')
        .eq('subject_id', subjectId)
        .order('name')
        .order('id')
      if (error) throw error
      return data
    },
  })
}
