import { lazy, Suspense } from 'react'
const MathBlock = lazy(() => import('./MathBlock'))
const QuestionMedia = lazy(() => import('../../features/media/QuestionMedia'))
const CodeBlock = lazy(() => import('./CodeBlock'))
export function ContentBlocks({ blocks = [] }) {
  return (
    <div className="content-blocks">
      {blocks.map((block, index) =>
        block.kind === 'math' ? (
          <Suspense key={index} fallback={<pre>{block.text}</pre>}>
            <MathBlock block={block} />
          </Suspense>
        ) : block.kind === 'code' ? (
          <Suspense
            key={index}
            fallback={
              <pre>
                <code>{block.text}</code>
              </pre>
            }
          >
            <CodeBlock block={block} />
          </Suspense>
        ) : block.kind === 'image' || block.kind === 'audio' ? (
          <Suspense key={index} fallback={<p>{block.text}</p>}>
            <QuestionMedia block={block} />
          </Suspense>
        ) : (
          <p key={index}>{block.text}</p>
        ),
      )}
    </div>
  )
}
