import { Link } from 'react-router-dom'
import {
  Upload,
  Play,
  ArrowRight,
  Eye,
  Languages,
  AudioLines,
  Quote,
  MessageCircleQuestion,
  BookOpen,
  Clock3,
} from 'lucide-react'
import { motion } from 'motion/react'
import { Button } from '../components/ui'
import { Sprig, Sketch, Arrow } from '../components/Sketch'
import './home.css'

const stages = [
  ['Record', 'Capture your family member preparing a favourite dish.'],
  ['Understand', 'AI listens to the instructions and watches each cooking action.'],
  ['Preserve', 'Keep an interactive recipe with the original memories woven in.'],
]
const features = [
  [Languages, 'Understands Hindi and English'],
  [AudioLines, 'Matches spoken words to gestures'],
  [Quote, 'Keeps their original expressions'],
  [Eye, 'Points out changes in colour and texture'],
  [MessageCircleQuestion, 'Flags uncertain measurements'],
  [BookOpen, 'Explains every step for beginners'],
] as const

export default function Home() {
  return (
    <>
      <section className="hero wrap">
        <div className="story">
          <div className="overline">
            <Sprig />
            Preserving family recipes
          </div>
          <h1>
            Some recipes are
            <br />
            measured in
            <br />
            <em>
              memories.
              <svg viewBox="0 0 320 20" aria-hidden="true">
                <path d="M2 16C80 0 229-1 317 14 206 5 101 6 2 16Z" />
                <path d="M58 18Q168 2 278 13Q174 6 58 18Z" />
              </svg>
            </em>
          </h1>
          <p>
            Turn your family’s cooking videos into beautiful,{' '}
            <span className="whitespace-nowrap">step-by-step</span> recipes. Keep the voice,
            gestures and little secrets that make every dish special.
          </p>
          <div className="hero-actions">
            <Button asChild>
              <Link to="/upload">
                <Upload />
                Upload cooking video
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/recipe/demo">
                <span className="play">
                  <Play fill="currentColor" />
                </span>
                Explore sample recipe
              </Link>
            </Button>
          </div>
        </div>
        <div className="portrait">
          <img
            fetchPriority="high"
            src="/images/dadi.webp"
            srcSet="/images/dadi-small.webp 820w, /images/dadi.webp 1402w"
            sizes="(max-width: 850px) 90vw, 46vw"
            alt="A smiling grandmother in a terracotta sari stirring grated carrots in a kadai in her sunlit kitchen"
          />
          <motion.div
            className="paper-note"
            initial={{ opacity: 0, y: 10, rotate: -5 }}
            animate={{ opacity: 1, y: 0, rotate: -5 }}
            transition={{ duration: 0.38 }}
          >
            <div>
              “Thoda sa aur bhuno...”
              <br />
              <span>— Dadi</span>
              <svg aria-hidden="true" viewBox="0 0 40 32">
                <path d="M18 29C12 25-5 3 6 3c7 0 10 8 11 13C20 7 35-3 35 7c0 7-12 17-17 22Z" />
              </svg>
            </div>
          </motion.div>
        </div>
      </section>
      <section className="how" id="how-it-works">
        <div className="wrap">
          <h2>
            <Sprig />
            How it works
            <Sprig />
          </h2>
          <div className="journey">
            {stages.map(([title, desc], i) => (
              <div key={title} className="phase">
                <Sketch index={i} />
                <h3>
                  <span>0{i + 1}.</span> {title}
                </h3>
                <p>{desc}</p>
                {i < 2 && <Arrow />}
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap preview">
        <Link className="dish" to="/recipe/demo?t=24" aria-label="See the roasting step">
          <img
            loading="lazy"
            src="/images/step-3.webp"
            alt="Glossy grated carrots roasting in a kadai"
          />
          <span>
            <Play fill="currentColor" size={16} />
            00:24 – 00:36
          </span>
        </Link>
        <div>
          <div className="overline">Inside a sample recipe</div>
          <h2>Dadi’s Gajar Ka Halwa</h2>
          <blockquote className="quote">
            “अब इसको थोड़ा और भूनो, जब तक इसका रंग बदल नहीं जाता।”
          </blockquote>
          <p>
            Roast the carrots over medium heat, stirring often until they soften and turn a deeper
            orange.
          </p>
          <div className="look">
            <Eye size={20} />
            Look for a glossy sheen before adding milk.
          </div>
          <Button asChild variant="outline">
            <Link to="/recipe/demo?t=24">
              <Clock3 />
              Open step 03 <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>
      <section className="features wrap">
        <h2>
          The little details <em>worth keeping.</em>
        </h2>
        <ul>
          {features.map(([Icon, title]) => (
            <li key={title}>
              <Icon />
              {title}
            </li>
          ))}
        </ul>
      </section>
      <section className="last">
        <div className="wrap">
          <img width="56" src="/mark.svg" alt="" />
          <h2>
            Preserve a recipe before
            <br />
            it becomes a <em>memory.</em>
          </h2>
          <Button asChild>
            <Link to="/upload">
              Start preserving
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>
    </>
  )
}
