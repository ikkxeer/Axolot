/**
 * Cambio de estado con la View Transition API: el estado nuevo aparece como un círculo
 * que crece desde el punto donde se ha hecho clic. Sin soporte, el cambio es inmediato.
 */
export function circleTransition(update: () => void, x: number, y: number, duration = 750) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } }
  if (!doc.startViewTransition) { update(); return }
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  const vt = doc.startViewTransition(update)
  vt.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration, easing: 'cubic-bezier(0.7, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  }).catch(() => {})
}
