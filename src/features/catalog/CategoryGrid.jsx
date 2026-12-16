import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CodeXml,
  FlaskConical,
  Globe2,
  Languages,
} from 'lucide-react'

const icons = new Map([
  ['languages', Languages],
  ['code', CodeXml],
  ['flask', FlaskConical],
  ['globe', Globe2],
  ['calculator', Calculator],
])

export function CategoryGrid({ categories, subjects }) {
  return (
    <div className="category-grid">
      {categories.map(({ id, name, slug, icon_key: key }) => {
        const Icon = icons.get(key) || BookOpen
        const count = subjects.filter(
          (subject) => subject.category_id === id,
        ).length
        return (
          <Link
            key={id}
            className="category-card"
            data-art={icons.has(key) ? key : 'book'}
            to={`/categories/${slug}`}
          >
            <Icon size={24} aria-hidden="true" />
            <strong>{name}</strong>
            <span>{count} môn học</span>
            <ArrowRight size={19} aria-hidden="true" />
          </Link>
        )
      })}
    </div>
  )
}
