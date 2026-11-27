import Header from './components/Header.jsx'
import Hero from './components/Hero.jsx'
import { Creators, HowItWorks, Impact, Marquee, Partners, Reflections, Rewards, Waitlist } from './components/Sections.jsx'
import { Logo } from './components/ui.jsx'

export default function App() {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        <Marquee />
        <HowItWorks />
        <Rewards />
        <Reflections />
        <Impact />
        <Creators />
        <Partners />
        <Waitlist />
      </main>
      <footer className="border-t border-line py-12">
        <div className="container-x flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Logo />
            <p className="mt-2 text-sm text-smoke">Celebrate, grow and connect. A social enterprise from Sydney.</p>
          </div>
          <p className="text-sm text-smoke">© 2026 RevelUp</p>
        </div>
      </footer>
    </>
  )
}
