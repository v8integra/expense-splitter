import { useEffect, useState } from 'react'

// Screens live in the URL hash, so refresh and the back button work and any
// static host can serve the app: "#/" is the Groups page, "#/group/<id>" is
// one group and "#/settings" is Settings.

export type Route =
  | { page: 'groups' }
  | { page: 'group'; groupId: string }
  | { page: 'settings' }

export function parseRoute(hash: string): Route {
  if (hash === '#/settings') return { page: 'settings' }
  const match = /^#\/group\/([^/]+)$/.exec(hash)
  return match?.[1] ? { page: 'group', groupId: decodeURIComponent(match[1]) } : { page: 'groups' }
}

export function hrefFor(route: Route): string {
  switch (route.page) {
    case 'group':
      return `#/group/${encodeURIComponent(route.groupId)}`
    case 'settings':
      return '#/settings'
    case 'groups':
      return '#/'
  }
}

export function useRoute() {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))

  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  const navigate = (next: Route) => {
    window.location.hash = hrefFor(next)
    setRoute(next)
  }

  return { route, navigate }
}
