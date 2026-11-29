import { BookOpen, BriefcaseBusiness, ChevronRight, FileText, Layers3 } from 'lucide-react'
import { useEffect, useLayoutEffect, useState, type MouseEvent } from 'react'
import { useTranslation } from './locale'

const sections = [
  ['#resume', '填写简历 / Add résumé', FileText],
  ['#target-role', '目标岗位 / Target role', BriefcaseBusiness],
  ['#experiences', '整理经历 / Prepare stories', Layers3],
] as const

// Embedded previews may set <base href="/">; a fragment must still resolve on the current profile.
export function profileAddress(fragment: string) {
  if (typeof document === 'undefined' || !document.baseURI || typeof window === 'undefined' || !window.location?.href) return fragment
  const address = new URL(fragment, window.location.href).href
  return new URL(fragment, document.baseURI).href === address ? fragment : address
}

export type FollowProfileLink = (event: MouseEvent<HTMLAnchorElement>, href: string) => void

function focusDestination(hash: string) {
  if (!hash) return
  const section = document.getElementById(hash.slice(1))
  if (!section) return
  // A story can be inside the archive, or be an additional résumé source.
  let disclosure = section.closest<HTMLDetailsElement>('details:not([open])')
  while (disclosure) {
    disclosure.open = true
    disclosure = disclosure.parentElement?.closest('details:not([open])') ?? null
  }
  const focusTarget = section.matches('details') ? section.querySelector<HTMLElement>(':scope > summary') : section
  focusTarget?.focus({ preventScroll: true })
  const scrollTarget = hash === '#behavioral-questions' ? section.closest('.profile-workspace') ?? section : section
  scrollTarget.scrollIntoView({ block: 'start' })
}

export function useProfileNavigation() {
  const [fragment, setFragment] = useState(() => window.location.hash)

  useEffect(() => {
    const sync = () => setFragment(window.location.hash)
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  useLayoutEffect(() => { focusDestination(fragment) }, [fragment])

  function follow(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (!document.getElementById(href.slice(1))) return
    event.preventDefault()
    if (window.location.hash !== href) window.history.pushState(window.history.state, '', new URL(href, window.location.href).href)
    if (fragment === href) focusDestination(href)
    else setFragment(href)
  }

  function finishNewRole() {
    if (!['#new-target-role','#edit-target-role'].includes(window.location.hash)) return
    const hash = '#target-role'
    window.history.replaceState(window.history.state, '', new URL(hash, window.location.href).href)
    setFragment(hash)
  }
  return { fragment, follow, finishNewRole }
}

type Navigation = ReturnType<typeof useProfileNavigation>

export function ProfileShortcuts({ navigation }: { navigation: Navigation }) {
  const t = useTranslation()
  const { fragment, follow } = navigation
  const selected = fragment === '#behavioral-questions' || fragment.startsWith('#experience-') ? '#experiences'
    : ['#new-target-role','#edit-target-role'].includes(fragment) ? '#target-role' : fragment
  return <nav className="profile-shortcuts" aria-label={t('个人档案导航 / Profile sections')}>
    {sections.map(([href, label, Icon]) => <a key={href} href={profileAddress(href)} aria-current={selected === href ? 'location' : undefined}
      onClick={event => follow(event, href)}>
      <span className="profile-shortcut-icon"><Icon size={20} aria-hidden="true"/></span>
      <strong>{t(label)}</strong><ChevronRight size={17} aria-hidden="true"/>
    </a>)}
  </nav>
}

export function StoryWorkspaceNav({ navigation }: { navigation: Navigation }) {
  const t = useTranslation()
  const { fragment, follow } = navigation
  const current = fragment === '#behavioral-questions' ? fragment : '#experiences'
  return <nav className="profile-workspace-nav" aria-label={t('经历素材导航 / Story collections')}>
    {([
      ['#experiences', '岗位匹配经历 / Role-matched stories', Layers3],
      ['#behavioral-questions', '宝洁八大问 / P&G eight questions', BookOpen],
    ] as const).map(([href, label, Icon]) =>
      <a key={href} href={profileAddress(href)} aria-current={href === current ? 'location' : undefined} onClick={event => follow(event, href)}>
        <Icon size={17} aria-hidden="true"/>{t(label)}
      </a>)}
  </nav>
}
