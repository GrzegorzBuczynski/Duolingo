import { useLayoutEffect, useRef } from 'react'

/**
 * Tekst dopasowany do przycisku o stalym rozmiarze: zmniejsza czcionke (max -> min px),
 * az caly tekst zmiesci sie w rodzicu bez lamania slow w srodku.
 */
export default function FitText({ text, max = 16, min = 10 }) {
  const ref = useRef(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    function fit() {
      const box = el.parentElement
      const style = getComputedStyle(box)
      const maxHeight = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      let size = max
      el.style.fontSize = `${size}px`
      while (size > min && (el.scrollWidth > el.clientWidth || el.scrollHeight > maxHeight)) {
        size -= 0.5
        el.style.fontSize = `${size}px`
      }
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [text, max, min])

  return <span ref={ref} className="fit-text">{text}</span>
}
