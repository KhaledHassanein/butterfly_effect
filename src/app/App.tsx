/**
 * Starter shell (Phase C0). Proves the toolchain, theme and asset pipeline work.
 * It deliberately shows NO analytical output: the engine (src/core) is built by
 * Kiro in milestones K1/K2 and the real studio UI arrives in C1.
 */
import { ASSETS, assetUrl } from './assetManifest.ts'
import { t } from './strings.ts'

/** Root component: branded landing frame with an honest build-status notice. */
export function App() {
  return (
    <main className="shell">
      <img
        className="shell__logo"
        src={assetUrl(ASSETS.logo)}
        alt={t('brand.logoAlt')}
        width={96}
        height={96}
      />
      <h1 className="shell__title">{t('brand.name')}</h1>
      <p className="shell__tagline">{t('brand.tagline')}</p>
      <p className="shell__status" role="status">
        {t('scaffold.status')}
      </p>
    </main>
  )
}
