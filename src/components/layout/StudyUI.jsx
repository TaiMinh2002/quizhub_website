import { Sparkle } from 'lucide-react'

export function StudyHeader({ art, title, description, children }) {
  return (
    <header className="study-heading" data-art={art}>
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
        {children && <div className="study-actions">{children}</div>}
      </div>
    </header>
  )
}

export function StudyEmpty({ icon: Icon, title, children }) {
  return (
    <div className="study-empty">
      <div aria-hidden="true">
        <Sparkle size={15} />
        <Icon size={32} />
        <Sparkle size={11} />
      </div>
      <h2>{title}</h2>
      {children}
    </div>
  )
}

export function LearnerIdentity({ profile }) {
  const roles = {
    member: 'Thành viên',
    teacher: 'Giáo viên',
    moderator: 'Kiểm duyệt viên',
    admin: 'Quản trị viên',
  }
  return (
    <div className="learner-identity">
      <span aria-hidden="true">
        {Array.from(profile.display_name.trim())[0]?.toLocaleUpperCase('vi')}
      </span>
      <div>
        <strong>{profile.display_name}</strong>
        <small>{roles[profile.role] || profile.role}</small>
      </div>
    </div>
  )
}
