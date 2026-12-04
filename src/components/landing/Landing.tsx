/**
 * Landing: the first screen. Cinematic but honest.
 * Why: a visitor must reach a usable studio in ONE click (the primary action), see how the
 * studio works at a glance, and read plainly what the tool is not. The hero artwork is
 * decoration only (empty alt text) and sits under a dark overlay so text stays readable.
 * No sound and no autoplay; the only motion is a slow CSS glow that reduced motion removes.
 */
import { ArrowRight, ShieldAlert, Upload } from 'lucide-react'
import type { ReactNode } from 'react'
import { ASSETS, assetUrl } from '../../app/assetManifest.ts'
import { t } from '../../app/strings.ts'
import { Button } from '../ui/Button.tsx'
import type { StageId } from '../layout/StageNav.tsx'

export interface LandingProps {
  /** Opens the studio with the example scenario loaded: the one-click path. */
  onOpenExample: () => void
  /** Opens the studio at the import step. */
  onImport: () => void
  /** Calculation engine status badge. */
  engineBadge?: ReactNode
}

/** The four steps of the "how it works" strip, each mapped to a studio stage. */
const STEPS: readonly Extract<StageId, 'oracle' | 'realities' | 'futures' | 'weaver'>[] = [
  'oracle',
  'realities',
  'futures',
  'weaver',
]

/**
 * Render the landing page.
 * @param props handlers for the two actions and an optional engine status badge
 * @returns the landing page element
 */
export function Landing({ onOpenExample, onImport, engineBadge }: LandingProps) {
  return (
    <div className="be-landing">
      <header className="be-landing__hero">
        <img className="be-landing__art" src={assetUrl(ASSETS.observatoryMoonlight)} alt="" aria-hidden="true" />
        <div className="be-landing__overlay" aria-hidden="true" />
        <div className="be-landing__glow" aria-hidden="true" />
        <div className="be-landing__inner">
          <div className="be-landing__brand">
            <img src={assetUrl(ASSETS.logo)} alt="" width={56} height={56} />
            <p className="be-landing__eyebrow">{t('landing.eyebrow')}</p>
          </div>
          <h1 className="be-landing__title">{t('brand.name')}</h1>
          <p className="be-landing__tagline">{t('brand.tagline')}</p>
          <p className="be-landing__lede">{t('landing.lede')}</p>
          <div className="be-landing__actions">
            <Button variant="primary" size="lg" icon={<ArrowRight size={20} />} onClick={onOpenExample}>
              {t('landing.cta.example')}
            </Button>
            <Button variant="secondary" size="lg" icon={<Upload size={20} />} onClick={onImport}>
              {t('landing.cta.import')}
            </Button>
          </div>
          <p className="be-landing__hint">{t('landing.cta.exampleHint')}</p>
          <div className="be-landing__engine">
            {engineBadge}
            <span>{t('common.notValidated')}</span>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <section className="be-landing__section" aria-labelledby="landing-how">
          <h2 className="be-landing__section-title" id="landing-how">
            {t('landing.how.title')}
          </h2>
          <p className="be-landing__section-lede">{t('landing.how.lede')}</p>
          <ol className="be-steps" aria-label={t('landing.aria.how')}>
            {STEPS.map((id) => (
              <li key={id} className="be-steps__item">
                <h3 className="be-steps__name">{t(`stage.${id}.name`)}</h3>
                <p className="be-steps__subtitle">{t(`stage.${id}.subtitle`)}</p>
                <p className="be-steps__body">{t(`landing.step.${id}`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="be-landing__section" aria-labelledby="landing-honesty">
          <div className="be-landing__honesty">
            <ShieldAlert className="be-landing__honesty-icon" size={28} aria-hidden="true" />
            <div>
              <h2 className="be-landing__honesty-title" id="landing-honesty">
                {t('landing.honesty.title')}
              </h2>
              <p>{t('landing.honesty.scope')}</p>
              <p>{t('landing.honesty.graph')}</p>
              <p>{t('landing.honesty.name')}</p>
              <p>{t('landing.honesty.data')}</p>
              <img
                className="be-landing__timeline"
                src={assetUrl(ASSETS.timeline)}
                alt=""
                aria-hidden="true"
              />
            </div>
          </div>
        </section>
      </main>

      <footer className="be-landing__footer">{t('landing.footer.art')}</footer>
    </div>
  )
}
