import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import './index.css'
import { Header, Footer } from './components/Layout'
import { Empty, Loading } from './components/ui'
import Home from './pages/Home'
const Recipe = lazy(() => import('./pages/Recipe'))
const Upload = lazy(() => import('./pages/Upload'))
const Processing = lazy(() => import('./pages/Processing'))
const Saved = lazy(() => import('./pages/Saved'))
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, networkMode: 'always' } },
})
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <Header />
          <main>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/recipe/:id" element={<Recipe />} />
                <Route path="/upload" element={<Upload />} />
                <Route path="/processing/:id" element={<Processing />} />
                <Route path="/recipes" element={<Saved />} />
                <Route
                  path="*"
                  element={
                    <Empty title="This page slipped out of the cookbook.">
                      We couldn’t find the page you’re looking for.
                    </Empty>
                  }
                />
              </Routes>
            </Suspense>
          </main>
          <Footer />
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
)
