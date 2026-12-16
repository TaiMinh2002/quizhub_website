function subjectOption(subject) {
  return (
    <option key={subject.id} value={subject.id}>
      {subject.name}
    </option>
  )
}

export function SubjectOptions({ taxonomy, categoryId }) {
  if (!taxonomy) return null
  const { categories, subjects } = taxonomy
  if (categoryId)
    return subjects
      .filter((subject) => subject.category_id === categoryId)
      .map(subjectOption)

  if (!categories.length) return subjects.map(subjectOption)
  return categories.map((category) => {
    const items = subjects.filter(
      (subject) => subject.category_id === category.id,
    )
    return items.length ? (
      <optgroup key={category.id} label={category.name}>
        {items.map(subjectOption)}
      </optgroup>
    ) : null
  })
}
