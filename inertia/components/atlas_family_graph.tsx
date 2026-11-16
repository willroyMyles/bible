import type { AtlasRelationship, AtlasSummary } from '../../shared/study_atlas'

export default function FamilyGraph({
  relations,
  entities,
}: {
  relations: AtlasRelationship[]
  entities: AtlasSummary[]
}) {
  const ids = [...new Set(relations.flatMap((relation) => [relation.from, relation.to]))]
  const ranks = new Map(ids.map((id) => [id, 0]))
  const isParent = (relation: AtlasRelationship) =>
    ['Father of', 'Mother of', 'Household father of'].includes(relation.label)
  // Bounded propagation over the reviewed acyclic pedigree, with spouses sharing a row.
  for (let iteration = 0; iteration < ids.length; iteration++) {
    for (const relation of relations) {
      if (isParent(relation))
        ranks.set(relation.to, Math.max(ranks.get(relation.to)!, ranks.get(relation.from)! + 1))
      if (relation.label === 'Husband of') {
        const rank = Math.max(ranks.get(relation.to)!, ranks.get(relation.from)!)
        ranks.set(relation.from, rank)
        ranks.set(relation.to, rank)
      }
    }
  }
  const maxRank = Math.max(...ranks.values())
  const points = new Map(
    ids.map((id) => {
      const peers = ids.filter((peer) => ranks.get(peer) === ranks.get(id))
      return [
        id,
        { x: (560 * (peers.indexOf(id) + 1)) / (peers.length + 1), y: 45 + ranks.get(id)! * 110 },
      ]
    })
  )
  return (
    <figure className="atlas-family-graph">
      <svg
        viewBox={`0 0 560 ${100 + maxRank * 110}`}
        role="img"
        aria-labelledby="family-graph-title family-graph-desc"
      >
        <title id="family-graph-title">Immediate family connections</title>
        <desc id="family-graph-desc">
          Parents appear above children. Horizontal branches connect spouses or other relatives.
          Dashed lines denote qualified relationships. Every branch is explained and cited in the
          text below.
        </desc>
        {relations.map((relation) => {
          const from = points.get(relation.from)!
          const to = points.get(relation.to)!
          return (
            <line
              key={`${relation.from}-${relation.to}-${relation.label}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              className={
                relation.certainty === 'qualified' ? 'atlas-family-graph__qualified' : undefined
              }
            >
              <title>
                {entities.find((entry) => entry.id === relation.from)?.name}{' '}
                {relation.label.toLowerCase()}{' '}
                {entities.find((entry) => entry.id === relation.to)?.name}
              </title>
            </line>
          )
        })}
        {ids.map((id) => {
          const point = points.get(id)!
          return (
            <g key={id}>
              <rect x={point.x - 60} y={point.y - 16} width="120" height="32" rx="5" />
              <text x={point.x} y={point.y + 5} textAnchor="middle">
                {entities.find((entry) => entry.id === id)?.name}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption>
        Selected family tree; the cited relationship list below is its text alternative.
      </figcaption>
    </figure>
  )
}
