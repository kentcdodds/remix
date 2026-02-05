import { describe, it, expect, beforeEach, afterEach } from 'vitest'

import { createRoot } from '../index.ts'
import type { Handle } from '../index.ts'
import { jsx } from '../lib/jsx.ts'

function element(type: any, props?: Record<string, unknown>, ...children: unknown[]) {
  let nextProps = props ? { ...props } : {}
  if (children.length > 0) {
    nextProps.children = children.length === 1 ? children[0] : children
  }
  return jsx(type, nextProps)
}

function Loading() {
  return () => element('div', {}, 'Loading...')
}

function PageA() {
  return () => element('div', {}, 'Page A')
}

function PageB(handle: Handle) {
  let loaded = false
  let timer = setTimeout(() => {
    loaded = true
    handle.update()
  }, 0)

  handle.signal.addEventListener('abort', () => {
    clearTimeout(timer)
  })

  return () => {
    if (!loaded) return element(Loading, {})
    return element('div', {}, 'Loaded!')
  }
}

function Outlet(handle: Handle, setup: { router: EventTarget; getRoute: () => string }) {
  handle.on(setup.router, { navigate: () => handle.update() })

  return () => {
    let route = setup.getRoute()
    let Component = route === '/a' ? PageA : PageB
    return element(Component, {})
  }
}

describe('handle.update after parent re-render', () => {
  let container!: HTMLDivElement
  let root!: ReturnType<typeof createRoot>
  let router!: EventTarget
  let route!: string

  beforeEach(() => {
    route = '/a'
    router = new EventTarget()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    root.render(element(Outlet, { setup: { router, getRoute: () => route } }))
    root.flush()
  })

  afterEach(() => {
    root.remove()
    container.remove()
  })

  it('updates when child returns a component after navigation', async () => {
    expect(container.textContent).toContain('Page A')

    route = '/b'
    router.dispatchEvent(new Event('navigate'))
    root.flush()
    expect(container.textContent).toContain('Loading...')

    await new Promise((resolve) => setTimeout(resolve, 0))
    root.flush()

    expect(container.textContent).toContain('Loaded!')
  })
})
