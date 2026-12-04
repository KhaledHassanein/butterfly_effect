/**
 * Registry of the example scenarios shipped with the studio.
 *
 * What: each entry pairs a model document (kept as its original JSON text, so
 * it is loaded exactly like a file the user imports) with study defaults that
 * are not part of the model (seed, runs, breach questions, featured choices).
 * Why: examples go through the same import and validation path as any user
 * model. Nothing here contains a result; results come from the engine.
 */
import type { BreachThreshold, Id } from '../app/engine/contract.ts'
import type { AssetPath } from '../app/assetManifest.ts'
import { ASSETS } from '../app/assetManifest.ts'
import type { StringKey } from '../app/strings.ts'
import pumpkinModelText from './pumpkin-co.model.json?raw'
import pumpkinStudy from './pumpkin-co.study.json'

/** A named set of interventions worth trying first. */
export interface FeaturedSelection {
  readonly id: string
  readonly labelKey: StringKey
  readonly interventionIds: readonly Id[]
}

export interface ExampleScenario {
  readonly id: string
  readonly titleKey: StringKey
  readonly summaryKey: StringKey
  readonly decisionKey: StringKey
  readonly fictionNoticeKey: StringKey
  /** Decorative scene for the scenario card. Never analytical output. */
  readonly illustration: AssetPath
  /** The model document, as JSON text. */
  readonly modelText: string
  readonly fileName: string
  readonly defaultSeed: number
  readonly defaultRuns: number
  /** Runs per candidate when the budget search is scored under uncertainty. */
  readonly optimizerRuns: number
  readonly thresholds: readonly BreachThreshold[]
  readonly featuredSelections: readonly FeaturedSelection[]
  /** Variable types the dependency graph hides until the user asks for them. */
  readonly graphHiddenByDefault: readonly ('parameter' | 'state' | 'derived')[]
}

export const EXAMPLES: readonly ExampleScenario[] = [
  {
    id: 'pumpkin-co',
    titleKey: 'example.pumpkin.title',
    summaryKey: 'example.pumpkin.summary',
    decisionKey: 'example.pumpkin.decision',
    fictionNoticeKey: 'example.pumpkin.fictionNotice',
    illustration: ASSETS.packingWorkshop,
    modelText: pumpkinModelText,
    fileName: pumpkinStudy.modelFile,
    defaultSeed: pumpkinStudy.defaultSeed,
    defaultRuns: pumpkinStudy.defaultRuns,
    optimizerRuns: pumpkinStudy.optimizerRuns,
    thresholds: pumpkinStudy.thresholds as readonly BreachThreshold[],
    featuredSelections: pumpkinStudy.featuredSelections as readonly FeaturedSelection[],
    graphHiddenByDefault: pumpkinStudy.graphHiddenByDefault as ExampleScenario['graphHiddenByDefault'],
  },
]

/** The scenario opened by the landing page's one-click action. */
export const PRIMARY_EXAMPLE_ID = 'pumpkin-co'

/**
 * Find an example by id.
 * @param id example id
 * @returns the example, or undefined when the id is unknown
 */
export function findExample(id: string): ExampleScenario | undefined {
  return EXAMPLES.find((example) => example.id === id)
}
