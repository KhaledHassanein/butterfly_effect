/**
 * StatTile: one headline figure with a label.
 * Why: a consistent way to show a key number. The value arrives already formatted from the
 * engine's outputs; this component never calculates or rounds anything (UI never calculates).
 */

export interface StatTileProps {
  label: string
  value: string
  unit?: string
  tone?: 'neutral' | 'amber' | 'mint' | 'rose'
  caption?: string
}

/**
 * Render a stat tile.
 * @param props label, formatted value, optional unit, accent tone and caption
 * @returns the tile element
 */
export function StatTile({ label, value, unit, tone = 'neutral', caption }: StatTileProps) {
  return (
    <div className={`be-stat be-stat--${tone}`}>
      <p className="be-stat__label">{label}</p>
      <p className="be-stat__value">
        {value}
        {unit && <span className="be-stat__unit">{unit}</span>}
      </p>
      {caption && <p className="be-stat__caption">{caption}</p>}
    </div>
  )
}
