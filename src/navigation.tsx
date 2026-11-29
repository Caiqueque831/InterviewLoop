import { isPagesBuild, routeHref } from './site'
import { connectionChanged, connectionStorage } from './ai-connection'
import { BarChart3, BookOpen, ClipboardCheck, Mic, FileText, LayoutDashboard, Menu, Settings, X } from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { aiStatus } from './ai'
import { useTranslation } from './locale'
import type { CompanionGender, Language } from './model'
import { CompanionPortrait } from './companion'

export const routes = [
  ['/', '首页', 'Home', LayoutDashboard],
  ['/profile', '个人档案', 'Profile', FileText],
  ['/prepare', '面试准备', 'Preparation', BookOpen],
  ['/mock', '模拟面试', 'Mock interview', Mic],
  ['/review', '面试复盘', 'Review', ClipboardCheck],
  ['/insights', '成长档案', 'Insights', BarChart3],
  ['/settings', '设置', 'Settings', Settings],
] as const

export function useServiceStatus() {
  const [status, setStatus] = useState<Awaited<ReturnType<typeof aiStatus>>>()
  useEffect(() => {
    let active = true
    let revision = 0
    function refresh() {
      const current = ++revision
      void aiStatus().then(value => { if (active && current === revision) setStatus(value) }, () => { if (active && current === revision) setStatus({ configured: false }) })
    }
    function sync(event: StorageEvent) { if (!event.key || event.key === connectionStorage) refresh() }
    window.addEventListener(connectionChanged, refresh)
    window.addEventListener('storage', sync)
    refresh()
    const interval = window.setInterval(refresh, 5000)
    return () => {
      active = false
      window.clearInterval(interval)
      window.removeEventListener(connectionChanged, refresh)
      window.removeEventListener('storage', sync)
    }
  }, [])
  return status
}

export function useServiceLabel(status: ReturnType<typeof useServiceStatus>) {
  const t = useTranslation()
  if (isPagesBuild) return t('课堂版 · 预置示例 / Classroom edition · Preset examples')
  return !status ? t('正在检查 AI / Checking AI') : status.local
    ? status.ready ? t('本地 AI 就绪 / Local AI ready') : t('本地 AI 未就绪 / Local AI not ready')
    : status.configured ? t('AI 已配置 / AI configured') : t('AI 未配置 / AI not configured')
}

export function Navigation({ base, menu, setMenu, navigate, language, changeLanguage, busy, gender, destinations = {} }: {
  base: string; menu: boolean; setMenu: (open: boolean) => void
  navigate: (route: string) => void; language: Language; changeLanguage: (language: Language) => void
  busy: boolean; gender?: CompanionGender; destinations?: Partial<Record<string, string>>
}) {
  const t = useTranslation()
  const menuToggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!menu) return
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setMenu(false)
      menuToggle.current?.focus()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [menu, setMenu])

  function follow(event: MouseEvent<HTMLAnchorElement>, path: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    navigate(path)
  }
  return <>
    <a href="#content" className="skip-link">{t('跳到主要内容 / Skip to main content')}</a>
    <header className="toolbar">
      <div className="brand-group">
        <button ref={menuToggle} type="button" className="menu icon-button" aria-label={menu ? t('关闭菜单 / Close menu') : t('打开菜单 / Open menu')}
          aria-expanded={menu} aria-controls="navigation" onClick={() => setMenu(!menu)}>
          {menu ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
        <a className="brand" href={routeHref('/')} aria-label="InterviewLoop" onClick={event => follow(event, '/')}>
          <span className="brand-mark" aria-hidden="true" /><span className="brand-name">Interview<i>Loop</i></span>
        </a>
      </div>
      <div className={'sidebar' + (menu ? ' is-open' : '')}>
        <nav id="navigation" aria-label={t('主导航 / Main navigation')}>
          {routes.filter(([path]) => path !== '/settings').map(([path, zh, en, Icon]) => <a key={path} href={routeHref(destinations[path] ?? path)} aria-current={base === path ? 'page' : undefined}
            onClick={event => follow(event, destinations[path] ?? path)}><Icon aria-hidden="true" /><span>{t([zh, en])}</span></a>)}
        </nav>
      </div>
      <div className="header-tools">
        <div className="language-switch" role="group" aria-label={t('界面及报告语言 / Interface and report language')}>
          <button type="button" lang="zh-CN" aria-pressed={language === 'zh'} disabled={busy}
            onClick={() => changeLanguage('zh')}>中文</button>
          <button type="button" lang="en" aria-pressed={language === 'en'} disabled={busy}
            onClick={() => changeLanguage('en')}>English</button>
        </div>
        <a className="settings-shortcut" aria-current={base === '/settings' ? 'page' : undefined} href={routeHref('/settings')} onClick={event => follow(event, '/settings')}
          aria-label={t('设置 / Settings')} title={t('设置 / Settings')}>
          <Settings size={16} aria-hidden="true" /><span className="settings-shortcut-label">{t('设置 / Settings')}</span><span className="companion-shortcut"><CompanionPortrait gender={gender} /></span>
        </a>
      </div>
    </header>
    {menu && <button type="button" className="nav-backdrop" tabIndex={-1} aria-label={t('关闭菜单 / Close menu')} onClick={() => {
      setMenu(false)
      menuToggle.current?.focus()
    }} />}
  </>
}
