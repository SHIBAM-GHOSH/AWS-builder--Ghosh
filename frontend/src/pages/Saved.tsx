import { useQuery } from '@tanstack/react-query'
import { serviceFor } from '../services/api'
import { useState } from 'react'
import { BookmarkMinus, BookOpen, Search, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useStore } from '../lib/store'
import { isSample } from '../services/mockApi'
import { Button } from '../components/ui'
import './flow.css'
function Cover({ id }: { id: string }) {
  const [broken, setBroken] = useState(false)
  const demo = isSample(id)
  const { data } = useQuery({
    queryKey: ['cover', id],
    enabled: !demo,
    queryFn: ({ signal }) => serviceFor(id).status(id, signal),
    gcTime: 0,
  })
  const url = demo ? '/images/step-6.webp' : data?.thumbnailUrl
  return url && !broken ? (
    <img src={url} onError={() => setBroken(true)} alt={demo ? 'Carrot halwa' : 'Recipe preview'} />
  ) : (
    <BookOpen className="sage" size={54} />
  )
}
export default function Saved() {
  const { saved, toggle, storageError } = useStore()
  const [search, setSearch] = useState('')
  const results = saved.filter((item) =>
    (item.title + ' ' + (item.cook || '')).toLowerCase().includes(search.toLowerCase().trim()),
  )
  return (
    <section className="wrap flow">
      <div className="flow-heading">
        <h1>
          My <em>recipes</em>
        </h1>
        <p>Bookmarks on this browser. Recordings and recipes may expire.</p>
      </div>
      {storageError && (
        <p className="notice">Browser storage is unavailable. Changes are in memory only.</p>
      )}
      {!!saved.length && (
        <label className="flex items-center gap-3 mb-6">
          <Search size={20} />
          <input
            type="search"
            placeholder="Search by recipe or cook"
            aria-label="Search recipes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      )}
      {!results.length ? (
        <div className="panel text-center py-12">
          <BookOpen size={42} className="mx-auto mb-5 sage" />
          <h2>{saved.length ? 'No matching recipes' : 'Your cookbook is waiting'}</h2>
          <p className="mb-6 mt-3">
            {saved.length
              ? 'Try a different name.'
              : 'Open a recipe and select Save to bookmark it here.'}
          </p>
          {saved.length ? (
            <Button onClick={() => setSearch('')}>Clear search</Button>
          ) : (
            <Button asChild>
              <Link to="/recipe/demo">
                Explore sample recipe <ArrowRight />
              </Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {results.map((entry) => (
            <div className="saved panel" key={entry.id}>
              <Link to={'/recipe/' + entry.id}>
                <Cover id={entry.id} />
                <div>
                  <small>{new Date(entry.date).toLocaleDateString()}</small>
                  <h2>{entry.title}</h2>
                  <p>{entry.cook}</p>
                </div>
              </Link>
              <button aria-label={'Remove ' + entry.title} onClick={() => toggle(entry)}>
                <BookmarkMinus />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
