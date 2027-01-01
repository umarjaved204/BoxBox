import type { PointerEvent } from 'react'
import { primaryLink, secondaryLink } from './links'

/** Moves the picture a little with the mouse. Touch and reduced motion leave it still. */
function parallax(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse') return
  const { left, top, width, height } = event.currentTarget.getBoundingClientRect()
  setShift(event.currentTarget, (event.clientX - left) / width - 0.5, (event.clientY - top) / height - 0.5)
}

function setShift(element: HTMLElement, x: number, y: number) {
  // At most 1% each way. The picture starts 3% larger than its box, which leaves 1.5% on every side.
  element.style.setProperty('--shift-x', `${x * -2}%`)
  element.style.setProperty('--shift-y', `${y * -2}%`)
}

export function Hero() {
  return (
    // From 768 px the picture fills the header. The height never crops the wheels or the front wing.
    <header
      onPointerMove={parallax}
      onPointerLeave={(event) => setShift(event.currentTarget, 0, 0)}
      className="relative flex flex-col overflow-hidden text-center md:h-[max(35rem,48vw,min(56.25vw,100svh))] md:justify-between"
    >
      <div className="relative z-10 px-4 pt-10 md:pt-[clamp(2rem,4vw,5rem)]">
        <h1 className="font-display text-7xl leading-none uppercase lg:text-8xl xl:text-9xl">BoxBox</h1>
        <p className="mt-2 text-lg md:text-xl">Unofficial race strategy sandbox</p>
      </div>
      <div className="relative overflow-hidden md:absolute md:inset-0">
        <div className="size-full transition-transform duration-500 ease-out motion-safe:transform-[translate(var(--shift-x,0),var(--shift-y,0))]">
          <div className="relative size-full origin-[50%_57%] scale-103 motion-safe:animate-push-in">
            <picture>
              <source media="(width < 48rem)" srcSet="/hero-car-phone.webp" width={1200} height={633} />
              <img
                src="/hero-car.webp"
                width={2400}
                height={1350}
                fetchPriority="high"
                alt="A black and red open-wheel race car in a dark pit lane, seen from the front"
                className="size-full object-cover"
              />
            </picture>
            {/* Strengthens the red light behind the car, and stays high so the black bodywork is not tinted. */}
            <div className="absolute inset-0 bg-radial-[44%_23%_at_50%_22%] from-accent/45 to-transparent mix-blend-color-dodge md:bg-radial-[28%_14%_at_50%_41%]" />
          </div>
        </div>
        <div className="absolute inset-0 bg-linear-to-b from-page via-transparent via-35% to-transparent" />
        <div className="absolute inset-0 bg-linear-to-t from-page to-transparent to-30%" />
        <div className="absolute inset-0 bg-linear-to-r from-page/90 via-transparent via-30% to-transparent" />
        <div className="absolute inset-0 bg-linear-to-l from-page/90 to-transparent to-30%" />
      </div>
      <p className="relative z-10 flex flex-wrap justify-center gap-3 px-4 pt-4 pb-6">
        <a href="#race" className={primaryLink}>
          Start race
        </a>
        <a href="#how-it-works" className={`${secondaryLink} bg-page/70`}>
          How it works
        </a>
      </p>
    </header>
  )
}
