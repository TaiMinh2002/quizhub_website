import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import java from 'highlight.js/lib/languages/java'
import python from 'highlight.js/lib/languages/python'
import sql from 'highlight.js/lib/languages/sql'
import css from 'highlight.js/lib/languages/css'
import xml from 'highlight.js/lib/languages/xml'
import 'highlight.js/styles/github-dark.css'
for (const [name, language] of Object.entries({
  javascript,
  java,
  python,
  sql,
  css,
  xml,
}))
  hljs.registerLanguage(name, language)
export default function CodeBlock({ block }) {
  if (!hljs.getLanguage(block.language))
    return (
      <pre>
        <code>{block.text}</code>
      </pre>
    )
  return (
    <pre>
      <code
        className="hljs"
        dangerouslySetInnerHTML={{
          __html: hljs.highlight(block.text, {
            language: block.language,
            ignoreIllegals: true,
          }).value,
        }}
      />
    </pre>
  )
}
