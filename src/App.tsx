import { useEffect } from 'react'
import { createHashRouter, RouterProvider } from 'react-router-dom'
import { Layout } from '@/components/Layout'
import { Home } from '@/pages/Home'
import { Browse } from '@/pages/Browse'
import { EntryDetail } from '@/pages/EntryDetail'
import { Books } from '@/pages/Books'
import { Favorites } from '@/pages/Favorites'
import { Encounters } from '@/pages/Encounters'
import { Characters } from '@/pages/Characters'
import { CharacterSheet } from '@/pages/CharacterSheet'
import { CharacterExport } from '@/pages/CharacterExport'
import { CharacterPlay } from '@/pages/CharacterPlay'
import { BuildPage, Builds } from '@/pages/Builds'
import { Skins } from '@/pages/Skins'
import { useSkin } from '@/hooks/useSkin'
import { useLibrary } from '@/store/useLibrary'
import { useT } from '@/hooks'

const router = createHashRouter([
  // Play mode takes the whole screen, outside the site's menu.
  { path: '/characters/:id/play', element: <CharacterPlay /> },
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'browse', element: <Browse /> },
      { path: 'browse/:type', element: <Browse /> },
      { path: 'entry/:key', element: <EntryDetail /> },
      { path: 'favorites', element: <Favorites /> },
      { path: 'encounters', element: <Encounters /> },
      { path: 'characters', element: <Characters /> },
      { path: 'characters/:id/export', element: <CharacterExport /> },
      { path: 'characters/:id', element: <CharacterSheet /> },
      { path: 'builds', element: <Builds /> },
      { path: 'builds/:kind', element: <Builds /> },
      { path: 'build/:id', element: <BuildPage /> },
      // Where the ship builder used to be.
      { path: 'ships', element: <Builds /> },
      { path: 'ships/:id', element: <BuildPage /> },
      { path: 'skins', element: <Skins /> },
      { path: 'books', element: <Books /> },
    ],
  },
])

export function App() {
  const init = useLibrary((s) => s.init)
  const status = useLibrary((s) => s.status)
  const error = useLibrary((s) => s.error)
  const theme = useLibrary((s) => s.theme)

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  useSkin()

  if (status === 'error') {
    return <LoadError error={error} />
  }

  return <RouterProvider router={router} />
}

function LoadError({ error }: { error?: string }) {
  const { t } = useT()
  return (
    <div className="p-6 text-red-600">
      {t.loadError} {error}
    </div>
  )
}
