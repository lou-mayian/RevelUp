import { useEffect, useState } from 'react'
import { Icon, Logo } from './ui.jsx'

const links = [
  { href: '#how', label: 'How it works' },
  { href: '#rewards', label: 'Rewards' },
  { href: '#impact', label: 'Impact' },
  { href: '#creators', label: 'Organisers' },
  { href: '#partners', label: 'Partners' },
]

export default function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        scrolled || open ? 'bg-white/90 shadow-[0_1px_0_#E5E5E2] backdrop-blur-md' : 'bg-transparent'
      }`}
    >
      <nav className="container-x flex h-16 items-center justify-between sm:h-20" aria-label="Main">
        <a href="#top" aria-label="RevelUp home"><Logo /></a>

        <ul className="hidden items-center gap-8 lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="group relative text-[15px] font-medium text-smoke transition-colors hover:text-ink">
                {l.label}
                <span className="absolute -bottom-1 left-0 h-px w-0 bg-red transition-all duration-300 group-hover:w-full" />
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <a href="#join" className="btn-ink hidden h-11 sm:inline-flex">Join the waitlist</a>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-ink/15 lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name={open ? 'close' : 'menu'} className="h-5 w-5" />
          </button>
        </div>
      </nav>

      <div className={`overflow-hidden transition-[max-height] duration-500 lg:hidden ${open ? 'max-h-96' : 'max-h-0'}`}>
        <ul className="container-x flex flex-col gap-1 pb-6">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-3 text-lg font-medium hover:bg-mist">
                {l.label}
              </a>
            </li>
          ))}
          <li className="pt-2">
            <a href="#join" onClick={() => setOpen(false)} className="btn-red w-full">Join the waitlist</a>
          </li>
        </ul>
      </div>
    </header>
  )
}
