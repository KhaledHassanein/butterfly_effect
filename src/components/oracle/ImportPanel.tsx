/**
 * ImportPanel: three ways to bring a model file into the studio.
 *
 * What: a file picker, a drag-and-drop zone and a paste box. A file over 1 MB is refused before
 * it is read. The text goes to `actions.loadText`, exactly as the user supplied it.
 * Why: a malformed or oversized file must never crash the page. The size check is only a
 * guard for the browser; the engine applies its own, stricter limits when it validates.
 */
import { Upload } from 'lucide-react'
import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { useStudio } from '../../app/state/studioContext.ts'
import { t } from '../../app/strings.ts'
import { Button, Callout, Field, Panel, fieldDescribedBy } from '../ui/index.ts'

const BYTES_PER_MEGABYTE = 1024 * 1024
/** Largest file the browser reads, in megabytes. */
const MAX_IMPORT_MEGABYTES = 1
const MAX_IMPORT_BYTES = MAX_IMPORT_MEGABYTES * BYTES_PER_MEGABYTE

/**
 * Render the import panel.
 * @returns a panel with picker, drop zone, paste box and any message about the last attempt
 */
export function ImportPanel() {
  const { actions } = useStudio()
  const pasteId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [pasted, setPasted] = useState('')
  const [dragging, setDragging] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const readFile = async (file: File, extra?: string) => {
    if (file.size > MAX_IMPORT_BYTES) {
      setMessage(t('oracle.import.tooLarge', { limit: MAX_IMPORT_MEGABYTES }))
      return
    }
    try {
      const text = await file.text()
      setMessage(extra ?? null)
      actions.loadText(text, { kind: 'import', fileName: file.name })
    } catch {
      setMessage(t('oracle.import.readError'))
    }
  }

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Clear the input so choosing the same file again still fires a change.
    event.target.value = ''
    if (file) void readFile(file)
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    const files = event.dataTransfer.files
    const file = files[0]
    if (file) void readFile(file, files.length > 1 ? t('oracle.import.multiple') : undefined)
  }

  const loadPasted = () => {
    if (pasted.trim() === '') {
      setMessage(t('oracle.import.empty'))
      return
    }
    setMessage(null)
    actions.loadText(pasted, { kind: 'import', fileName: t('oracle.import.pasteName') })
  }

  return (
    <Panel title={t('oracle.import.title')} subtitle={t('oracle.import.lede')}>
      <div className="be-stack">
        <div
          className={`oracle-drop${dragging ? ' oracle-drop--active' : ''}`}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <Upload size={28} aria-hidden="true" />
          <p>{dragging ? t('oracle.import.dropActive') : t('oracle.import.drop')}</p>
          <input
            ref={inputRef}
            className="oracle-drop__input"
            type="file"
            accept=".json,application/json"
            tabIndex={-1}
            aria-hidden="true"
            onChange={onPick}
          />
          <Button onClick={() => inputRef.current?.click()}>{t('oracle.import.choose')}</Button>
        </div>
        {message && (
          <Callout tone="warning" role="alert">
            {message}
          </Callout>
        )}
        <Field label={t('oracle.import.paste.label')} hint={t('oracle.import.paste.hint')} htmlFor={pasteId}>
          <textarea
            id={pasteId}
            className="be-input oracle-paste"
            rows={6}
            spellCheck={false}
            value={pasted}
            aria-describedby={fieldDescribedBy(pasteId, true, false)}
            onChange={(event) => setPasted(event.target.value)}
          />
        </Field>
        <div className="be-row">
          <Button variant="secondary" onClick={loadPasted}>
            {t('oracle.import.paste.button')}
          </Button>
        </div>
      </div>
    </Panel>
  )
}
