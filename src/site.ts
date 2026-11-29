export const isPagesBuild = import.meta.env?.MODE === 'pages'

const base = import.meta.env?.BASE_URL ?? '/'
const detailRoute = /^\/interviews\/[^/]+\/(prepare|review)$/

export function assetHref(path: string) {
  return base + path
}

export function routeHref(path: string): string
export function routeHref(path: string | undefined): string | undefined
export function routeHref(path: string | undefined) {
  if (!isPagesBuild || !path?.startsWith('/') || path.startsWith('//')) return path
  const [, pathname, query, hash] = path.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/) ?? []
  if (!pathname) return path
  const section = pathname.match(detailRoute)?.[1]
  if (section) {
    // GitHub Pages can serve the section directory for every locally created interview.
    const params = new URLSearchParams(query)
    params.set('view', pathname)
    return base + section + '/?' + params.toString() + (hash ?? '')
  }
  return base + pathname.slice(1).replace(/\/?$/, pathname === '/' ? '' : '/') + (query ?? '') + (hash ?? '')
}

export function routeAddress(current = location) {
  if (!isPagesBuild) return current.pathname + current.search
  const pathname = '/' + current.pathname.slice(base.length).replace(/\/$/, '')
  const params = new URLSearchParams(current.search)
  const view = params.get('view')
  if (!view || '/' + view.match(detailRoute)?.[1] !== pathname) return pathname + current.search
  params.delete('view')
  const search = params.toString()
  return view + (search ? '?' + search : '')
}
