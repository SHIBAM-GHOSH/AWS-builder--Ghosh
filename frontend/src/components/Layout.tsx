import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Upload, Menu, X, Bookmark, Heart } from 'lucide-react'
import { Button } from './ui'
import { useStore } from '../lib/store'
import { config } from '../lib/config'
import './layout.css'
function Brand() {
  return (
    <Link to="/" className="brand" aria-label="Andaaz Se home">
      <img src="/mark.svg" alt="" />
      <span>
        Andaaz <em>Se</em>
      </span>
    </Link>
  )
}
export function Header() {
  const [open, setOpen] = useState(false)
  const { pathname, hash, key } = useLocation()
  useEffect(() => {
    setOpen(false)
    const names: Record<string, string> = {
      '': 'A family cookbook',
      recipe: 'Recipe',
      recipes: 'My recipes',
      upload: 'Upload video',
      processing: 'Preparing recipe',
    }
    document.title = (names[pathname.split('/')[1]] || 'Page not found') + ' · Andaaz Se'
    if (!pathname.startsWith('/processing/') && useStore.getState().preview)
      useStore.getState().setPreview(undefined)
    if (hash === '#how-it-works') document.getElementById('how-it-works')?.scrollIntoView()
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash, key])
  return (
    <header
      className="top"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
    >
      <div className="wrap nav-wrap">
        <Brand />
        <nav id="links" className={open ? 'open' : ''} aria-label="Main navigation">
          <Link to="/#how-it-works">How it works</Link>
          <NavLink to="/recipe/demo">Sample recipe</NavLink>
          <NavLink to="/recipes">
            <Bookmark size={17} />
            My recipes
          </NavLink>
        </nav>
        <div className="nav-end">
          <Button asChild className="nav-upload">
            <Link to="/upload">
              <Upload />
              Upload video
            </Link>
          </Button>
          <button
            className="menu-btn"
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-controls="links"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  )
}
export function Footer() {
  return (
    <footer>
      <div className="wrap">
        <div>
          <Brand />
          <p>A family cookbook in their own words.</p>
        </div>
        <div className="footer-info">
          {config.github && <a href={config.github}>GitHub</a>}
          {config.credits && <span>{config.credits}</span>}
          <span>
            Built with <Heart size={14} fill="currentColor" /> on AWS
          </span>
        </div>
      </div>
    </footer>
  )
}
