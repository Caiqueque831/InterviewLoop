import { routeHref } from './site'
import { interviewName } from './sample-identity'
import { Bookmark, ChevronDown } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useTranslation } from './locale'
import { displayVersion } from './localize-reports'
import { sectionLabels } from './labels'
import { projectCasesAnchor } from './workspace-navigation'
import { interviewFieldLabel } from './interview-fields'
import type { Interview, Language } from './model'
import type { Save } from './prepare'
import './preparation-favorites.css'

export const favoritesLink = '/prepare#favorites'
export const prepAnchor = (itemId: string) => 'prep-' + encodeURIComponent(itemId)

export function linkedPrepSection(interview: Interview, hash: string) {
  if (hash === '#' + projectCasesAnchor) return 'cases'
  return interview.prep.find(item => '#' + prepAnchor(item.id) === hash)?.section ?? 'jd'
}

export function PreparationFavorites({ interviews, language, save }: {
  interviews: Interview[]; language: Language; save: Save
}) {
  const t = useTranslation()
  const panel = useRef<HTMLDetailsElement>(null)
  const favorites = interviews.flatMap(interview =>
    interview.prep.filter(item => item.favorite).map(item => ({ interview, item })))
  useEffect(() => {
    function openFromLink() {
      if (window.location.hash === '#favorites' && panel.current) panel.current.open = true
    }
    openFromLink()
    window.addEventListener('hashchange', openFromLink)
    return () => window.removeEventListener('hashchange', openFromLink)
  }, [])

  return <details id="favorites" ref={panel} className="card prep-favorites">
    <summary><span className="favorite-heading"><Bookmark size={20} aria-hidden="true" />
      {t('我的收藏 / My favorites')} <span className="favorite-count">{favorites.length}</span></span>
      <ChevronDown size={18} className="favorite-disclosure" aria-hidden="true" /></summary>
    {favorites.length ? <ul className="favorite-list">
      {favorites.map(({ interview, item }) => {
        const version = displayVersion(item, language)
        const answer = item.section !== 'questions' && (version?.content?.script?.trim() || version?.text?.trim())
        return <li key={JSON.stringify([interview.id, item.id])}>
          <p className="meta">{[interviewName(interview, 'company', t), interviewName(interview, 'role', t), interviewFieldLabel(interview.round ?? '', 'round', t), t(sectionLabels[item.section])].filter(Boolean).join(' · ')}</p>
          <h3>{version?.content?.question || item.question}</h3>
          {answer && <details className="favorite-script"><summary>{t('查看回答 / Read answer')}</summary>
            <p className="preserve">{answer}</p></details>}
          <div className="actions">
            <a className="favorite-source" href={routeHref('/interviews/' + interview.id + '/prepare#' + prepAnchor(item.id))}>{t('回到原题 / Open original question')} ↗</a>
            <button className="favorite-remove" type="button" onClick={() => void save(current => ({
              ...current, interviews: current.interviews.map(record => record.id === interview.id ? {
                ...record, prep: record.prep.map(row => row.id === item.id ? { ...row, favorite: false } : row),
              } : record),
            }))}>{t('取消收藏 / Remove favorite')}</button>
          </div>
        </li>
      })}
    </ul> : <p className="meta favorite-empty">{t('在准备题下点击「收藏」，就能在这里找到想再练的题目和回答。 / Select Favorite on a preparation question to keep it here with its answer.')}</p>}
  </details>
}
