// A kitchen in morning light, behind part of the website. They are our own renders, and only decoration.
export default function Scene({ name, first }) {
  return (
    <picture className="scene" aria-hidden="true">
      {first && <source media="(max-width: 640px)" srcSet={`/scenes/${name}-tall.webp`} />}
      <img src={`/scenes/${name}.webp`} alt="" decoding="async" loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : 'auto'} />
    </picture>
  )
}
