import { Link } from '@adonisjs/inertia/react'
import { peopleLinks } from '../../shared/people.js'
export default function PersonLinks({
  name,
  atlas,
  family,
}: {
  name: string
  atlas?: string
  family?: string
}) {
  const match = peopleLinks.find((p) =>
    atlas ? p.id === atlas : family === p.family && p.sourceName === name
  )
  const term = match?.name ?? name.split('/').at(-1)!
  const query = encodeURIComponent(term)
  const verse = (reference: string) => (
    <Link className="il" href={'/bible?reference=' + encodeURIComponent(reference)}>
      {reference}
    </Link>
  )
  return (
    <section className="person-links" aria-label="Linked person sources">
      {match && (
        <>
          <p>
            {match.relationship} · {verse(match.passage)}
          </p>
          <p>
            <Link
              className="il"
              href={'/atlas?view=map&passage=' + encodeURIComponent(match.location)}
            >
              {match.place}
            </Link>{' '}
            · {verse(match.location)}
          </p>
        </>
      )}
      <div>
        {!atlas && (
          <Link className="il" href={match ? '/atlas/' + match.id : '/atlas?search=' + query}>
            {match ? 'Atlas profile' : 'Find related study atlas entries'}
          </Link>
        )}
        {!family && (
          <Link
            className="il"
            href={match ? '/family-tree?person=' + match.family : '/family-tree?search=' + query}
          >
            {match ? 'Family relationships' : 'Search family tree'}
          </Link>
        )}
        {(atlas || family) && (
          <Link className="il" href={'/names?match=exact&search=' + query}>
            Name meaning &amp; spelling
          </Link>
        )}
      </div>
      {!match && (
        <small>
          Compare source records separately. A shared spelling can refer to different people.
        </small>
      )}
    </section>
  )
}
