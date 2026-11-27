import { useEffect, useState } from 'react'
import { Icon } from './ui.jsx'

const words = ['Celebrate.', 'Grow.', 'Connect.']

// A phone showing a RevelUp event card, so visitors see the product straight away.
function PhoneMock() {
  return (
    <div className="relative mx-auto w-[280px] sm:w-[310px] animate-floaty">
      <div className="absolute -inset-10 -z-10 rounded-full bg-red/10 blur-3xl" aria-hidden="true" />
      <div className="rounded-[44px] bg-ink p-3 shadow-2xl shadow-ink/30">
        <div className="overflow-hidden rounded-[34px] bg-mist">
          <div className="flex items-center justify-between px-5 pt-5">
            <span className="font-display text-lg font-bold">For you</span>
            <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white">840 pts</span>
          </div>

          <div className="m-4 overflow-hidden rounded-3xl bg-white shadow-lg shadow-ink/5">
            <div className="relative flex h-40 items-center justify-center bg-ink">
              <div className="absolute inset-0 opacity-30 [background:radial-gradient(circle_at_70%_80%,#D62828,transparent_60%)]" aria-hidden="true" />
              <span className="relative flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur">
                <Icon name="play" className="h-5 w-5 translate-x-0.5" />
              </span>
              <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-[11px] font-semibold">Games night</span>
              <span className="absolute right-3 top-3 rounded-full bg-red px-3 py-1 text-[11px] font-bold text-white">Free</span>
            </div>
            <div className="space-y-2.5 p-4">
              <p className="font-display text-lg font-bold leading-tight">Rooftop Games Night</p>
              <p className="text-xs text-smoke">Sat · 7:00 pm · Leave home by 6:50</p>
              <span className="inline-block rounded-full bg-mist px-2.5 py-1 text-[11px] font-semibold">Coming alone? You're welcome</span>
              <div className="flex items-center gap-2 pt-1">
                <div className="flex -space-x-2">
                  {['ZA', 'LB', 'MK'].map((i, n) => (
                    <span key={i} className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[10px] font-bold text-white ${n === 1 ? 'bg-red' : 'bg-ink'}`}>{i}</span>
                  ))}
                </div>
                <span className="text-xs font-semibold">12 going</span>
              </div>
              <span className="mt-1 flex h-10 items-center justify-center rounded-xl bg-ink text-sm font-semibold text-white">I'm going</span>
            </div>
          </div>

          <div className="mx-4 mb-5 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-red-soft text-red"><Icon name="gift" className="h-4 w-4" /></span>
            <div className="flex-1">
              <p className="text-xs font-semibold">2 tickets to your reward</p>
              <div className="mt-1.5 grid grid-cols-10 gap-1">
                {Array.from({ length: 10 }).map((_, i) => (
                  <span key={i} className={`h-1.5 rounded-full ${i < 8 ? 'bg-ink' : i === 9 ? 'bg-red' : 'bg-line'}`} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Hero() {
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 60)
    return () => clearTimeout(t)
  }, [])

  return (
    <section id="top" className="relative overflow-hidden pt-28 sm:pt-36">
      <div className="container-x grid items-center gap-16 pb-20 lg:grid-cols-[1.15fr_.85fr] lg:pb-28">
        <div>
          <p className={`inline-flex items-center gap-2 rounded-full border border-ink/10 px-4 py-2 text-sm font-medium transition-all duration-700 ${loaded ? 'opacity-100' : 'translate-y-3 opacity-0'}`}>
            <span className="h-2 w-2 rounded-full bg-red animate-pulseDot" aria-hidden="true" />
            First pilot coming soon in Sydney
          </p>

          <h1 className="mt-6 font-display text-[44px] font-extrabold leading-[0.98] tracking-tight sm:text-7xl lg:text-[84px]">
            {words.map((w, i) => (
              <span
                key={w}
                className={`block transition-all duration-700 ease-out ${loaded ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'} ${i === 2 ? 'text-red' : ''}`}
                style={{ transitionDelay: `${150 + i * 140}ms` }}
              >
                {w}
              </span>
            ))}
          </h1>

          <p
            className={`mt-7 max-w-xl text-lg leading-relaxed text-smoke transition-all duration-700 sm:text-xl ${loaded ? 'opacity-100' : 'translate-y-4 opacity-0'}`}
            style={{ transitionDelay: '600ms' }}
          >
            RevelUp is the events app for belonging. Find something on tonight, meet people who get you,
            earn rewards for showing up, and keep the memories. Every booking helps fund education and clean water.
          </p>

          <div
            className={`mt-9 flex flex-col gap-3 sm:flex-row transition-all duration-700 ${loaded ? 'opacity-100' : 'translate-y-4 opacity-0'}`}
            style={{ transitionDelay: '750ms' }}
          >
            <a href="#join" className="btn-red group">
              Join the waitlist
              <Icon name="arrow" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </a>
            <a href="#partners" className="btn-ghost">For organisers and partners</a>
          </div>
        </div>

        <div className={`transition-all duration-1000 ${loaded ? 'opacity-100' : 'translate-y-10 opacity-0'}`} style={{ transitionDelay: '400ms' }}>
          <PhoneMock />
        </div>
      </div>
    </section>
  )
}
