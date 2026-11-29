import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { DemoPage } from './demo'
import { LanguageContext } from './locale'
import type { Language } from './model'
import './style.css'

function OfflineDemo() {
  const [language, setLanguage] = useState<Language>('zh')
  function select(next: Language) { document.documentElement.lang = next; setLanguage(next) }
  return <LanguageContext.Provider value={language}>
    <header className="toolbar"><div className="brand" aria-label="InterviewLoop">
      <span className="brand-mark" aria-hidden="true"/><span className="brand-name">Interview<i>Loop</i></span></div>
      <div className="language-switch" role="group" aria-label="Language">
        <button onClick={()=>select('zh')} aria-pressed={language==='zh'}>中文</button>
        <button onClick={()=>select('en')} aria-pressed={language==='en'}>English</button>
      </div></header>
    <main id="content"><DemoPage/></main>
  </LanguageContext.Provider>
}

createRoot(document.getElementById('root')!).render(<OfflineDemo/>)
