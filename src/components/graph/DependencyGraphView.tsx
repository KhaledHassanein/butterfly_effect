/**
 * DependencyGraphView: the model's dependency graph drawn with Cytoscape.
 *
 * What: every node and arrow comes from the engine's `DependencyGraph` prop. Nodes differ by
 * shape and fill (parameter, state, derived); arrows into a variable come from its equation:
 * solid for "uses this tick's value", dashed and curved for "uses last tick's value". Nodes
 * the caller lists as changed get a double amber outline. Selecting a node highlights its direct
 * neighbours and dims the rest. A legend, view buttons and the "N hidden" notice are included.
 *
 * Why: the picture must never disagree with the equations, so the UI infers no edge. Layout is
 * display only (see layout.ts). An arrow means "this variable's equation refers to that
 * variable", not causation. A canvas is not accessible, so GraphAdjacencyList shows the same
 * edges as text; the lead places it next to this view.
 */
import cytoscape from 'cytoscape'
import type { Core, ElementDefinition } from 'cytoscape'
import { Maximize, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { DependencyGraph, Id, VariableType } from '../../app/engine/contract.ts'
import { t, type StringKey } from '../../app/strings.ts'
import { readChartTheme } from '../charts/chartTheme.ts'
import { buildGraphStyle } from './graphStyle.ts'
import { hiddenCounts, layoutLayers, visibleGraph } from './layout.ts'
import './graph.css'

export interface DependencyGraphViewProps {
  readonly graph: DependencyGraph
  readonly hiddenTypes: readonly VariableType[]
  readonly selectedId: Id | null
  readonly onSelect: (id: Id | null) => void
  /** Ids the engine found different between baseline and scenario; drawn with an amber ring. */
  readonly changedIds?: readonly Id[]
}

const FIT_PADDING_PX = 36
const ZOOM_STEP = 1.25
// Low enough that the widest example graph still fits a phone-width canvas.
const MIN_ZOOM = 0.08
const MAX_ZOOM = 3

function hiddenKey(type: VariableType, count: number): StringKey {
  return `graph.hidden.${type}.${count === 1 ? 'one' : 'other'}`
}

function ToolbarButton({ label, onClick, children }: { readonly label: string; readonly onClick: () => void; readonly children: ReactNode }) {
  return (
    <button type="button" className="graph-button" aria-label={label} title={label} onClick={onClick}>
      {children}
    </button>
  )
}

function EdgeSample({ kind }: { readonly kind: 'current' | 'previous' }) {
  return (
    <svg className={`graph-edge-sample graph-edge-sample--${kind}`} viewBox="0 0 40 14" aria-hidden="true">
      <path className="graph-edge-sample__line" d={kind === 'current' ? 'M2 7 H30' : 'M2 11 Q16 -3 30 7'} />
      <path className="graph-edge-sample__head" d="M29 2 L38 7 L29 12 Z" />
    </svg>
  )
}

/**
 * Cytoscape view of the engine's dependency graph.
 * @param props graph, type filter, selection and optional changed ids
 * @returns the interactive view, or null when the graph has no nodes
 */
export function DependencyGraphView({ graph, hiddenTypes, selectedId, onSelect, changedIds = [] }: DependencyGraphViewProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const cyRef = useRef<Core | null>(null)
  const onSelectRef = useRef(onSelect)
  useEffect(() => {
    onSelectRef.current = onSelect
  })

  const visible = useMemo(() => visibleGraph(graph, hiddenTypes), [graph, hiddenTypes])
  const positions = useMemo(() => layoutLayers(visible.nodes, visible.edges), [visible])
  const hidden = useMemo(() => hiddenCounts(graph, hiddenTypes), [graph, hiddenTypes])
  const changedKey = changedIds.join('|')
  const hasNodes = graph.nodes.length > 0

  // Create the Cytoscape instance once; destroy it on unmount.
  useEffect(() => {
    const host = hostRef.current
    if (host === null || !hasNodes) return undefined
    const cy = cytoscape({
      container: host,
      elements: [],
      style: buildGraphStyle(readChartTheme()),
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      autoungrabify: true,
      boxSelectionEnabled: false,
    })
    cy.on('tap', 'node', (event) => onSelectRef.current(event.target.id()))
    cy.on('tap', (event) => {
      if (event.target === cy) onSelectRef.current(null)
    })
    cyRef.current = cy
    return () => {
      cy.destroy()
      cyRef.current = null
    }
  }, [hasNodes])

  // Replace the drawn elements whenever the visible graph changes.
  useEffect(() => {
    const cy = cyRef.current
    if (cy === null) return
    const elements: ElementDefinition[] = [
      ...visible.nodes.map((node) => ({
        group: 'nodes' as const,
        data: { id: node.id, label: node.label, type: node.type },
        position: { x: positions.get(node.id)?.x ?? 0, y: positions.get(node.id)?.y ?? 0 },
      })),
      ...visible.edges.map((edge) => ({
        group: 'edges' as const,
        data: { id: `${edge.from}>${edge.to}:${edge.kind}`, source: edge.from, target: edge.to, kind: edge.kind },
      })),
    ]
    cy.batch(() => {
      cy.elements().remove()
      cy.add(elements)
    })
    cy.fit(undefined, FIT_PADDING_PX)
  }, [visible, positions])

  // Selection and changed markers are classes, re-applied after any element replacement.
  useEffect(() => {
    const cy = cyRef.current
    if (cy === null) return
    cy.batch(() => {
      cy.elements().removeClass('dimmed selected changed')
      for (const id of changedKey === '' ? [] : changedKey.split('|')) cy.getElementById(id).addClass('changed')
      const node = selectedId === null ? null : cy.getElementById(selectedId)
      if (node !== null && node.nonempty()) {
        cy.elements().not(node.closedNeighborhood()).addClass('dimmed')
        node.addClass('selected')
      }
    })
  }, [visible, selectedId, changedKey])

  const zoomBy = useCallback((factor: number) => {
    const cy = cyRef.current
    if (cy === null) return
    cy.zoom({ level: cy.zoom() * factor, renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 } })
  }, [])
  const fit = useCallback(() => {
    const cy = cyRef.current
    if (cy === null) return
    const node = selectedId === null ? null : cy.getElementById(selectedId)
    cy.fit(node !== null && node.nonempty() ? node.closedNeighborhood() : undefined, FIT_PADDING_PX)
  }, [selectedId])
  const reset = useCallback(() => {
    onSelectRef.current(null)
    cyRef.current?.fit(undefined, FIT_PADDING_PX)
  }, [])
  const zoomIn = useCallback(() => zoomBy(ZOOM_STEP), [zoomBy])
  const zoomOut = useCallback(() => zoomBy(1 / ZOOM_STEP), [zoomBy])

  if (!hasNodes) return null

  return (
    <section className="graph-view">
      <div className="graph-toolbar" role="group" aria-label={t('graph.controls.label')}>
        <ToolbarButton label={t('graph.control.fit')} onClick={fit}><Maximize aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label={t('graph.control.zoomIn')} onClick={zoomIn}><ZoomIn aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label={t('graph.control.zoomOut')} onClick={zoomOut}><ZoomOut aria-hidden="true" /></ToolbarButton>
        <ToolbarButton label={t('graph.control.reset')} onClick={reset}><RotateCcw aria-hidden="true" /></ToolbarButton>
      </div>
      <div
        ref={hostRef}
        className="graph-canvas"
        role="group"
        tabIndex={0}
        aria-label={t('graph.aria', { nodes: visible.nodes.length, edges: visible.edges.length })}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onSelect(null)
        }}
      />
      {hidden.map(({ type, count }) => (
        <p key={type} className="graph-hidden" role="status">
          {t(hiddenKey(type, count), { count })}
        </p>
      ))}
      <ul className="graph-legend" aria-label={t('graph.legend.title')}>
        {(['parameter', 'state', 'derived'] as const).map((type) => (
          <li key={type} className="graph-legend__item">
            <span className={`graph-node-sample graph-node-sample--${type}`} aria-hidden="true" />
            {t(`graph.legend.${type}`)}
          </li>
        ))}
        <li className="graph-legend__item">
          <EdgeSample kind="current" />
          {t('graph.legend.current')}
        </li>
        <li className="graph-legend__item">
          <EdgeSample kind="previous" />
          {t('graph.legend.previous')}
        </li>
        {changedIds.length > 0 && (
          <li className="graph-legend__item">
            <span className="graph-node-sample graph-node-sample--changed" aria-hidden="true" />
            {t('graph.legend.changed')}
          </li>
        )}
      </ul>
      <p className="graph-note">{t('graph.note')}</p>
    </section>
  )
}
