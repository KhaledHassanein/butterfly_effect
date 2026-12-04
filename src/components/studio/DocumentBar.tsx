/**
 * DocumentBar: the header strip describing the loaded model.
 *
 * What: model name, where it came from, an "edited" marker, the validation badge (not validated,
 * invalid or valid), the short fingerprint when valid, and the export, save and close buttons.
 * Why: the person must always know which model is on screen and whether the engine has checked
 * it. "Not validated" is shown in amber and never styled like "valid". The bar reads state and
 * calls actions; it computes nothing about the model.
 */
import { Download, Save, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { findExample } from '../../examples/index.ts'
import { downloadText } from '../../app/state/exporters.ts'
import { useStudio } from '../../app/state/studioContext.ts'
import { displayModel, validatedModel, type DocumentSource } from '../../app/state/studioState.ts'
import { shortFingerprint } from '../../app/view/format.ts'
import { t } from '../../app/strings.ts'
import { Badge, IconButton } from '../ui/index.ts'
import './studio.css'

/** How long the "saved" message stays on screen. */
const NOTE_VISIBLE_MS = 4000
const FILE_SAFE = /[^A-Za-z0-9_-]/g
const JSON_MIME = 'application/json'

function sourceText(source: DocumentSource): string {
  if (source.kind === 'example') return findExample(source.exampleId) ? t('studio.doc.sourceExample') : source.exampleId
  if (source.kind === 'import') return t('studio.doc.sourceImport', { name: source.fileName })
  return t('studio.doc.sourceSaved', { name: source.name })
}

/**
 * Render the loaded-model strip.
 * @returns the bar, or null when no document is loaded
 */
export function DocumentBar() {
  const { state, actions } = useStudio()
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    if (note === null) return
    const timer = window.setTimeout(() => setNote(null), NOTE_VISIBLE_MS)
    return () => window.clearTimeout(timer)
  }, [note])

  const loaded = state.document
  if (!loaded) return <span>{t('common.model.none')}</span>

  const model = displayModel(state)
  const name = typeof model?.name === 'string' && model.name.trim() !== '' ? model.name : t('studio.doc.untitled')
  const valid = validatedModel(state)
  const status = state.validation.status === 'none' ? (loaded.syntaxError || !model ? 'none' : 'unavailable') : state.validation.status
  const tone = { valid: 'mint', invalid: 'rose', unavailable: 'amber', none: 'rose' } as const
  const fileId = typeof model?.id === 'string' ? model.id.replace(FILE_SAFE, '_') : ''

  return (
    <div className="studio-docbar" aria-label={t('studio.doc.label')} role="group">
      <strong className="studio-docbar__name">{name}</strong>
      <span className="studio-docbar__source">{sourceText(loaded.source)}</span>
      {loaded.edited && (
        <span title={t('studio.doc.edited.title')}>
          <Badge tone="violet">{t('studio.doc.edited')}</Badge>
        </span>
      )}
      <span title={t(`studio.doc.status.${status}.title`)}>
        <Badge tone={tone[status]}>{t(`studio.doc.status.${status}`)}</Badge>
      </span>
      {valid && (
        <code className="studio-docbar__fingerprint" title={t('studio.doc.fingerprint.title')}>
          {t('studio.doc.fingerprint', { value: shortFingerprint(valid.fingerprint) })}
        </code>
      )}
      <span className="studio-docbar__actions">
        <IconButton
          label={t('studio.doc.export')}
          icon={<Download size={18} />}
          onClick={() => downloadText(`${fileId || t('studio.doc.exportName')}.model.json`, loaded.text, JSON_MIME)}
        />
        <IconButton
          label={t('studio.doc.save')}
          icon={<Save size={18} />}
          onClick={() => setNote(actions.saveCurrentDocument(name) ? t('studio.doc.saved') : t('studio.doc.saveFailed'))}
        />
        <IconButton label={t('studio.doc.close')} icon={<X size={18} />} onClick={actions.closeDocument} />
      </span>
      <span className="studio-docbar__note" role="status">
        {note}
      </span>
    </div>
  )
}
