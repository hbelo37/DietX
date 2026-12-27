import { useEffect, useRef } from 'react'

// One sentence that lights up word by word as it is scrolled past
export default function Statement({ children }) {
  const ref = useRef(null)
  const words = children.split(' ')
  useEffect(() => {
    const box = ref.current
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    let frame = 0
    const paint = () => {
      frame = 0
      const { top, height } = box.getBoundingClientRect()
      const seen = (window.innerHeight * 0.86 - top) / (height + window.innerHeight * 0.34)
      ;[...box.children].forEach((word, i) => { word.style.opacity = Math.min(1, Math.max(0.2, seen * (words.length + 5) - i)) })
    }
    const onScroll = () => { frame ||= requestAnimationFrame(paint) }
    paint()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll) }
  }, [words.length])
  return <p className="statement" ref={ref}>{words.flatMap((word, i) => [<span key={i}>{word}</span>, ' '])}</p>
}
