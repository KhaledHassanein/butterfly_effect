/**
 * AppShell: the frame around every studio screen (header, stage navigation, main region).
 * Why: gives all stages one consistent structure with the right landmarks: a skip link, a
 * banner header (logo, model name, engine status), the stage navigation and a single
 * <main id="main">. After a stage change, focus moves to the main region so keyboard and
 * screen-reader users land at the new content, not back at the navigation.
 */
import { useEffect, useRef, type ReactNode } from 'react'
import { ASSETS, assetUrl } from '../../app/assetManifest.ts'
import { t } from '../../app/strings.ts'
import { SkipLink } from '../ui/SkipLink.tsx'
import { StageNav, type StageId, type StageStatus } from './StageNav.tsx'

export interface AppShellProps {
  activeStage: StageId
  onStageChange: (stage: StageId) => void
  stageStatus?: Partial<Record<StageId, StageStatus>>
  /** Model-name slot in the header. */
  headerSlot?: ReactNode
  /** Calculation engine status slot in the header. */
  engineBadge?: ReactNode
  onHome: () => void
  children: ReactNode
}

/**
 * Render the studio frame around the active stage.
 * @param props active stage, change and home handlers, optional status and header slots, content
 * @returns the shell element
 */
export function AppShell({
  activeStage,
  onStageChange,
  stageStatus,
  headerSlot,
  engineBadge,
  onHome,
  children,
}: AppShellProps) {
  const mainRef = useRef<HTMLElement>(null)
  const firstRender = useRef(true)

  useEffect(() => {
    // Skip the first render so opening the studio does not steal focus from the page.
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    mainRef.current?.focus()
    window.scrollTo({ top: 0 })
  }, [activeStage])

  return (
    <div className="be-shell">
      <SkipLink />
      <header className="be-shell__header">
        <button
          type="button"
          className="be-shell__brand"
          onClick={onHome}
          aria-label={t('common.nav.goHome')}
        >
          <img src={assetUrl(ASSETS.logo)} alt="" width={32} height={32} />
          <span className="be-shell__brand-name">{t('brand.name')}</span>
        </button>
        <div className="be-shell__model">{headerSlot}</div>
        {engineBadge && <div className="be-shell__engine">{engineBadge}</div>}
      </header>
      <StageNav active={activeStage} onChange={onStageChange} status={stageStatus} />
      <main id="main" className="be-shell__main" ref={mainRef} tabIndex={-1}>
        <div className="be-shell__content">{children}</div>
      </main>
    </div>
  )
}
