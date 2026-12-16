import { Route, RotateCcw, Check } from 'lucide-react'

function Choice({ active, onClick, children }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}>
      {active && <Check size={15} aria-hidden="true" />}
      {children}
    </button>
  )
}

export function StudyPaths({ paths, path, section, topic, select }) {
  const tracks = [...new Set(paths.map((item) => item.track))]
  const sections = [...new Set(path?.topics.map((item) => item.section))]
  return (
    <section className="study-paths" aria-label="Lộ trình ôn tập">
      <div className="path-heading">
        <h2>
          <Route size={23} aria-hidden="true" />
          Lộ trình ôn tập
        </h2>
        {path && (
          <button type="button" className="reset-link" onClick={() => select()}>
            <RotateCcw size={15} aria-hidden="true" />
            Bỏ chọn
          </button>
        )}
      </div>
      {tracks.map((track) => (
        <div className="path-row" key={track} role="group" aria-label={track}>
          <strong>{track}</strong>
          <div className="path-options">
            {paths
              .filter((item) => item.track === track)
              .map((item) => (
                <Choice
                  key={item.id}
                  active={path?.id === item.id}
                  onClick={() => select(item)}
                >
                  {item.name}
                </Choice>
              ))}
          </div>
        </div>
      ))}
      {path && (
        <div className="path-detail">
          <h3>
            {path.name}{' '}
            <span>
              · {sections.length} chuyên đề · {path.topics.length} chủ đề
            </span>
          </h3>
          {path.description && <p>{path.description}</p>}
          <div
            className="path-options path-sections"
            role="group"
            aria-label="Chuyên đề"
          >
            <Choice active={!section} onClick={() => select(path)}>
              Tất cả chuyên đề
            </Choice>
            {sections.map((name) => (
              <Choice
                key={name}
                active={name === section}
                onClick={() => select(path, name)}
              >
                {name}
              </Choice>
            ))}
          </div>
          {sections
            .filter((name) => !section || section === name)
            .map((name) => (
              <div
                className="path-row"
                key={name}
                role="group"
                aria-label={name}
              >
                <strong>{name}</strong>
                <div className="path-options path-topics">
                  {path.topics
                    .filter((item) => item.section === name)
                    .map((item) => (
                      <Choice
                        key={item.id}
                        active={item.id === topic}
                        onClick={() =>
                          select(path, name, item.id === topic ? null : item)
                        }
                      >
                        {item.name}
                      </Choice>
                    ))}
                </div>
              </div>
            ))}
          {path.practice_forms?.length > 0 && (
            <p>Gợi ý luyện tập · {path.practice_forms.join(' · ')}</p>
          )}
        </div>
      )}
    </section>
  )
}
