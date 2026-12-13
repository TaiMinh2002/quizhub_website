import katex from 'katex'
import 'katex/dist/katex.min.css'
export default function MathBlock({ block }) {
  return (
    <div
      className="math-block"
      dangerouslySetInnerHTML={{
        __html: katex.renderToString(block.text, {
          trust: false,
          strict: 'error',
          throwOnError: false,
          maxExpand: 200,
          maxSize: 10,
          displayMode: true,
          output: 'htmlAndMathml',
        }),
      }}
    />
  )
}
