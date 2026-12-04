/**
 * Stage boundary: keeps one broken screen from blanking the whole studio.
 *
 * What: a React error boundary around the active stage.
 * Why: a screen can meet a document shape nobody anticipated. If rendering
 * fails, the person still has the navigation and the header, sees a plain
 * explanation, and can move to another stage or load a different model.
 * Nothing is shown in place of the failed screen: no numbers, no chart.
 */
import { Component, type ReactNode } from 'react'
import { t } from '../../app/strings.ts'
import { Callout } from '../ui/index.ts'

interface StageBoundaryProps {
  /** Changes when the stage or the document changes, which clears a previous failure. */
  readonly resetKey: string
  readonly children: ReactNode
}

interface StageBoundaryState {
  readonly failedKey: string | null
  readonly message: string | null
}

/** Error boundary for the active stage. Recovers when `resetKey` changes. */
export class StageBoundary extends Component<StageBoundaryProps, StageBoundaryState> {
  state: StageBoundaryState = { failedKey: null, message: null }

  static getDerivedStateFromError(error: unknown): Partial<StageBoundaryState> {
    return { message: error instanceof Error ? error.message : String(error) }
  }

  componentDidCatch(): void {
    // Remember which screen failed so moving elsewhere shows the new screen again.
    this.setState({ failedKey: this.props.resetKey })
  }

  render(): ReactNode {
    const failedHere = this.state.message !== null && (this.state.failedKey ?? this.props.resetKey) === this.props.resetKey
    if (!failedHere) return this.props.children
    return (
      <Callout tone="error" title={t('studio.crash.title')} role="alert">
        <p>{t('studio.crash.body')}</p>
        <p>
          <code>{this.state.message}</code>
        </p>
      </Callout>
    )
  }
}
