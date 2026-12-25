import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { tabs } from './data'
import '@fontsource-variable/manrope/index.css'
import './style.css'
import './lab.css'
import { Show } from './live/show'

const Lab = lazy(() => import('./lab'))
const inLab = () => tabs.some((t) => location.hash === '#' + t.id)

function Entry() {
  const [lab, open] = useState(inLab)
  useEffect(() => {
    const change = () => open(inLab())
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  return lab ? (
    <Suspense fallback={null}>
      <Lab />
    </Suspense>
  ) : (
    <Show />
  )
}
createRoot(document.getElementById('root')!).render(<Entry />)
