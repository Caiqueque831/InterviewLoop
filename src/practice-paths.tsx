import { ArrowRight, BookOpen, FileText } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from './locale'
import { setSampleMode } from './material-settings'
import { isPagesBuild, routeHref } from './site'
import './practice-paths.css'

export function PracticePaths() {
  const t = useTranslation()
  const id = useId()
  const [failed, setFailed] = useState(false)

  function start(example: boolean) {
    try {
      setSampleMode(example)
    } catch {
      setFailed(true)
      return
    }
    // Navigate after the preference is saved so the destination loads the matching workspace.
    window.location.assign(routeHref(example ? '/profile?from=guide' : '/profile#resume'))
  }

  return <div className="practice-paths" role="group" aria-label={t('选择练习材料 / Choose practice materials')}>
    <button type="button" className="practice-path path-example" aria-labelledby={id + '-example-title'} aria-describedby={id + '-example-description'} onClick={() => start(true)}>
      <span className="path-symbol"><BookOpen aria-hidden="true"/></span>
      <span className="path-copy"><strong id={id + '-example-title'}>{t('用示例试一场 / Try a sample interview')}</strong>
        <span id={id + '-example-description'}>{t('用示例简历测试，免 API Key。 / Try the sample résumé. No API key.')}</span></span>
      <ArrowRight className="path-arrow" aria-hidden="true"/>
    </button>
    <button type="button" className="practice-path path-personal" aria-labelledby={id + '-personal-title'} aria-describedby={id + '-personal-description'} onClick={() => start(false)}>
      <span className="path-symbol"><FileText aria-hidden="true"/></span>
      <span className="path-copy"><strong id={id + '-personal-title'}>{t('用我的简历准备 / Prepare with my résumé')}</strong>
        <span id={id + '-personal-description'}>{isPagesBuild
          ? t('导入简历，手动准备面试。 / Import your résumé and prepare manually.')
          : t('先导入简历，可连接 AI 深挖经历。 / Import your résumé. Connect AI to develop stories.')}</span></span>
      <ArrowRight className="path-arrow" aria-hidden="true"/>
    </button>
    {failed && <p className="error" role="alert">{t('未能切换练习材料。请检查浏览器是否允许本站存储数据，再试一次。 / Could not switch materials. Check whether your browser allows storage for this site, then try again.')}</p>}
  </div>
}
