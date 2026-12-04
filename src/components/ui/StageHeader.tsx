/**
 * StageHeader: the page heading of a stage.
 * Why: puts the themed name, the always-visible plain subtitle and the one-paragraph
 * description at the top of every stage in the same way. It is the page's h1.
 */
import type { ReactNode } from 'react'
import { t } from '../../app/strings.ts'
import { STAGE_ORDER, type StageId } from '../layout/StageNav.tsx'

export interface StageHeaderProps {
  stage: StageId
  actions?: ReactNode
}

/**
 * Render a stage header from the string catalogue.
 * @param props stage id and optional action buttons
 * @returns the header element
 */
export function StageHeader({ stage, actions }: StageHeaderProps) {
  return (
    <header className="be-stage-header">
      <div className="be-stage-header__text">
        <p className="be-stage-header__eyebrow">
          {t('stage.eyebrow', { position: STAGE_ORDER.indexOf(stage) + 1, total: STAGE_ORDER.length })}
        </p>
        <h1 className="be-stage-header__title">{t(`stage.${stage}.name`)}</h1>
        <p className="be-stage-header__subtitle">{t(`stage.${stage}.subtitle`)}</p>
        <p className="be-stage-header__description">{t(`stage.${stage}.description`)}</p>
      </div>
      {actions && <div className="be-stage-header__actions">{actions}</div>}
    </header>
  )
}
