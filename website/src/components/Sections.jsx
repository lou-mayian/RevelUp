import { useState } from 'react'
import { Icon, Reveal, SectionHeading } from './ui.jsx'

/* ---------- Event types marquee ---------- */
const types = ['Games nights', 'Live music and DJs', 'Culture nights', 'Sport and fitness', 'Workshops', 'Networking', 'Food and markets', 'Faith and community', 'Outdoors', 'Study sessions', 'Comedy', 'Volunteering']

export function Marquee() {
  const row = [...types, ...types]
  return (
    <section aria-label="Event types" className="border-y border-ink bg-ink py-5 text-white">
      <div className="overflow-hidden">
        <ul className="flex w-max animate-marquee items-center gap-10 whitespace-nowrap">
          {row.map((t, i) => (
            <li key={i} className="flex items-center gap-10 font-display text-xl font-semibold sm:text-2xl" aria-hidden={i >= types.length}>
              {t}
              <span className="h-2 w-2 rounded-full bg-red-bright" aria-hidden="true" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ---------- How it works ---------- */
const steps = [
  { icon: 'play', title: 'Discover', text: 'Scroll short videos of real events near you: every kind, from games nights to culture festivals. New types are checked before they go live.' },
  { icon: 'map', title: 'Plan', text: 'See the run sheet, the venue and how long it runs. RevelUp works out your travel time and tells you when to leave home.' },
  { icon: 'users', title: 'Go, even alone', text: 'Tick "coming alone" and the host makes sure someone says hello. Events are about people, not just drinks.' },
  { icon: 'camera', title: 'Remember', text: 'Every event gets a memory pocket: photos, the people you met and where you met them, all in one place.' },
]

export function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 py-24 sm:py-32">
      <div className="container-x">
        <SectionHeading eyebrow="How it works" title="From “what's on?” to “see you next time.”" intro="Four simple steps that turn a night out into real friendships." />
        <ol className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 100} className="group bg-white p-8 transition-colors duration-500 hover:bg-ink">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mist text-ink transition-colors duration-500 group-hover:bg-red group-hover:text-white">
                  <Icon name={s.icon} />
                </span>
                <span className="font-display text-sm font-semibold text-ash">0{i + 1}</span>
              </div>
              <h3 className="mt-8 font-display text-2xl font-bold transition-colors duration-500 group-hover:text-white">{s.title}</h3>
              <p className="mt-3 leading-relaxed text-smoke transition-colors duration-500 group-hover:text-white/70">{s.text}</p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---------- Rewards ---------- */
const tiers = [
  { name: 'Explorer', at: 'Start here' },
  { name: 'Regular', at: '10 tickets' },
  { name: 'Insider', at: '20 tickets' },
  { name: 'Legend', at: '40 tickets' },
]

export function Rewards() {
  return (
    <section id="rewards" className="scroll-mt-20 bg-ink py-24 text-white sm:py-32">
      <div className="container-x grid gap-16 lg:grid-cols-2 lg:items-center">
        <div>
          <SectionHeading light eyebrow="Rewards" title="Show up. Level up." intro="You earn points for buying tickets, making connections and saving memories. Every 10th ticket unlocks a reward ticket, and RevelUp pays the discount, not the organiser." />
          <Reveal as="ul" delay={150} className="mt-10 space-y-4">
            {[
              'Points for tickets, connections and memories',
              'A reward ticket after every 10 tickets',
              'Bigger discounts as you move up a level',
              '1,000 points = $10 credit towards your next event',
            ].map((t) => (
              <li key={t} className="flex items-start gap-3 text-white/80">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red text-white"><Icon name="check" className="h-3.5 w-3.5" /></span>
                {t}
              </li>
            ))}
          </Reveal>
        </div>

        <Reveal delay={200} className="rounded-[32px] border border-white/10 bg-white/[0.04] p-6 sm:p-10">
          <p className="eyebrow text-white/60">Your level</p>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {tiers.map((t, i) => (
              <div key={t.name} className={`rounded-2xl p-4 transition-transform duration-300 hover:-translate-y-1 ${i === 1 ? 'bg-white text-ink' : 'bg-white/[0.06]'}`}>
                <p className="font-display text-lg font-bold">{t.name}</p>
                <p className={`mt-1 text-sm ${i === 1 ? 'text-smoke' : 'text-white/60'}`}>{t.at}</p>
              </div>
            ))}
          </div>
          <div className="mt-8">
            <div className="flex justify-between text-sm"><span className="font-semibold">8 of 10 tickets</span><span className="text-white/60">2 to go</span></div>
            <div className="mt-3 grid grid-cols-10 gap-1.5" role="img" aria-label="8 of 10 tickets collected">
              {Array.from({ length: 10 }).map((_, i) => (
                <span key={i} className={`h-3 rounded-full ${i < 8 ? 'bg-white' : i === 9 ? 'bg-red-bright' : 'bg-white/15'}`} />
              ))}
            </div>
          </div>
          <div className="mt-8 flex items-center justify-between rounded-2xl bg-red p-5">
            <div>
              <p className="eyebrow text-white/80">Reward ticket</p>
              <p className="mt-1 font-display text-xl font-bold">Your next event, discounted</p>
            </div>
            <Icon name="gift" className="h-8 w-8" />
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ---------- Reflections ---------- */
export function Reflections() {
  return (
    <section className="py-24 sm:py-32">
      <div className="container-x grid gap-14 lg:grid-cols-2 lg:items-center">
        <Reveal className="order-2 lg:order-1">
          <div className="mx-auto max-w-md space-y-4">
            {[
              { from: 'Someone you met at Games Night', text: 'You made me feel welcome when I didn’t know anyone.', tags: ['Kind', 'Funny', 'Great listener'] },
              { from: 'Someone you met at Culture Night', text: 'Loved your story about home. Let’s go to the next one together.', tags: ['Warm', 'Inspiring'] },
            ].map((r, i) => (
              <div key={i} className={`rounded-3xl border border-line bg-white p-6 shadow-sm transition-transform duration-500 hover:-translate-y-1 ${i === 1 ? 'ml-8' : ''}`}>
                <p className="text-sm font-medium text-smoke">{r.from}</p>
                <p className="mt-2 text-lg font-medium leading-snug">“{r.text}”</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {r.tags.map((t) => <span key={t} className="rounded-full bg-mist px-3 py-1 text-sm font-medium">{t}</span>)}
                </div>
              </div>
            ))}
          </div>
        </Reveal>
        <div className="order-1 lg:order-2">
          <SectionHeading eyebrow="Reflections" title="Kind words, privately." intro="After an event, you can leave a short, private note for someone you met: what you appreciated about them. It's free, it's only ever seen by them, and it helps people grow in confidence." />
        </div>
      </div>
    </section>
  )
}

/* ---------- Impact ---------- */
const causes = [
  { icon: 'book', title: 'Education', text: 'Schools, learning hubs and libraries for young people.' },
  { icon: 'drop', title: 'Clean water', text: 'Safe water for communities that live without it.' },
  { icon: 'home', title: 'Orphanages', text: 'Care and support for children without families.' },
]

export function Impact() {
  return (
    <section id="impact" className="scroll-mt-20 border-t border-line bg-mist py-24 sm:py-32">
      <div className="container-x">
        <div className="grid gap-12 lg:grid-cols-[1fr_1fr] lg:items-end">
          <SectionHeading eyebrow="Social enterprise" title="Half our profit goes to good." />
          <Reveal delay={100}>
            <p className="text-lg leading-relaxed text-smoke">
              RevelUp is a social enterprise. After our investors are paid back, <strong className="font-semibold text-ink">50% of RevelUp's remaining net profit</strong> goes to charity. Every dollar is published openly, so you can see exactly where it went.
            </p>
          </Reveal>
        </div>

        <Reveal className="mt-14 overflow-hidden rounded-3xl bg-white" delay={100}>
          <div className="grid sm:grid-cols-3">
            {[
              { k: 'First', t: 'Investors are repaid', d: 'So we can build and grow sustainably.' },
              { k: '50%', t: 'Of what remains to charity', d: 'Chosen causes, fully transparent.' },
              { k: '50%', t: 'Back into RevelUp', d: 'Better events, better rewards, more cities.' },
            ].map((s, i) => (
              <div key={i} className={`p-8 ${i > 0 ? 'border-t border-line sm:border-l sm:border-t-0' : ''}`}>
                <p className={`font-display text-5xl font-extrabold ${i === 1 ? 'text-red' : 'text-ink'}`}>{s.k}</p>
                <p className="mt-3 font-semibold">{s.t}</p>
                <p className="mt-1 text-smoke">{s.d}</p>
              </div>
            ))}
          </div>
        </Reveal>

        <div className="mt-6 grid gap-6 sm:grid-cols-3">
          {causes.map((c, i) => (
            <Reveal key={c.title} delay={i * 100} className="group rounded-3xl border border-line bg-white p-8 transition-all duration-500 hover:-translate-y-1 hover:shadow-xl hover:shadow-ink/5">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-white transition-colors duration-500 group-hover:bg-red"><Icon name={c.icon} /></span>
              <h3 className="mt-6 font-display text-xl font-bold">{c.title}</h3>
              <p className="mt-2 text-smoke">{c.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Organisers, DJs and creators ---------- */
const tools = [
  { icon: 'star', title: 'A professional page', text: 'Your portfolio, your website link, past events and reviews in one place.' },
  { icon: 'clipboard', title: 'Run sheets and planning', text: 'Venue, timings and who does what, shared with your team.' },
  { icon: 'qr', title: 'Tickets and check-in', text: 'Every guest gets a QR ticket. Scan at the door, no lists.' },
  { icon: 'mic', title: 'Get paid for your videos', text: 'Creators earn a share of the bookings their videos bring in.' },
]

export function Creators() {
  return (
    <section id="creators" className="scroll-mt-20 py-24 sm:py-32">
      <div className="container-x">
        <SectionHeading eyebrow="For organisers, DJs and creators" title="Everything you need to host a great night." intro="Like a booking platform, but built around community: show your work, fill your events and grow your following." />
        <div className="mt-14 grid gap-6 sm:grid-cols-2">
          {tools.map((t, i) => (
            <Reveal key={t.title} delay={(i % 2) * 120} className="group flex gap-5 rounded-3xl border border-line p-7 transition-colors duration-500 hover:border-ink">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-mist transition-colors duration-500 group-hover:bg-ink group-hover:text-white"><Icon name={t.icon} /></span>
              <div>
                <h3 className="font-display text-xl font-bold">{t.title}</h3>
                <p className="mt-2 leading-relaxed text-smoke">{t.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- Partners and investors ---------- */
export function Partners() {
  return (
    <section id="partners" className="scroll-mt-20 bg-ink py-24 text-white sm:py-32">
      <div className="container-x grid gap-14 lg:grid-cols-[1.1fr_.9fr]">
        <div>
          <SectionHeading light eyebrow="For partners and investors" title="Loneliness is a big problem. Belonging is a big opportunity." />
          <Reveal delay={100}>
            <p className="mt-6 text-lg leading-relaxed text-white/70">
              Thousands of students, newcomers and young professionals arrive in cities every year and struggle to find their people.
              RevelUp turns events into belonging, and turns that belonging into funding for education and clean water.
            </p>
          </Reveal>
          <Reveal delay={200} className="mt-10 grid gap-4 sm:grid-cols-2">
            {[
              { t: 'Revenue', d: 'Booking fees, then promoted events and ads. Creators are paid first from bookings their videos bring.' },
              { t: 'Pilot', d: 'Starting small with student housing events in Sydney, then universities and newcomer communities.' },
              { t: 'Moat', d: 'Rewards, memories and Reflections keep people coming back, and connected.' },
              { t: 'Impact', d: 'Investors repaid first, then 50% of net profit to charity, published openly.' },
            ].map((x) => (
              <div key={x.t} className="rounded-2xl border border-white/10 p-5">
                <p className="font-display text-lg font-bold">{x.t}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-white/65">{x.d}</p>
              </div>
            ))}
          </Reveal>
        </div>

        <Reveal delay={150} className="flex flex-col justify-between rounded-[32px] bg-white p-8 text-ink sm:p-10">
          <div>
            <p className="eyebrow text-red">Why I'm building this</p>
            <p className="mt-5 font-display text-2xl font-semibold leading-snug sm:text-[28px]">
              “When I moved to Sydney, I learned how hard it is to find your people in a new city. RevelUp is the app I wished I had: events where nobody has to stand alone.”
            </p>
          </div>
          <div className="mt-10 flex flex-col gap-5 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">Lou Bath</p>
              <p className="text-sm text-smoke">Founder, RevelUp</p>
            </div>
            <a href="#join" className="btn-ink">Talk to us</a>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ---------- Waitlist ---------- */
export function Waitlist() {
  const [sent, setSent] = useState(false)
  const [role, setRole] = useState('Going to events')

  function onSubmit(e) {
    e.preventDefault()
    // TODO: connect to the Supabase "waitlist" table when the pilot goes live.
    setSent(true)
  }

  return (
    <section id="join" className="scroll-mt-20 py-24 sm:py-32">
      <div className="container-x">
        <Reveal className="relative overflow-hidden rounded-[40px] border border-ink p-8 sm:p-14">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-red/10 blur-2xl" aria-hidden="true" />
          <div className="relative grid gap-12 lg:grid-cols-2">
            <div>
              <p className="eyebrow text-red">Join the waitlist</p>
              <h2 className="mt-3 font-display text-4xl font-bold leading-tight sm:text-5xl">Be first through the door.</h2>
              <p className="mt-4 text-lg text-smoke">Get early access to the pilot, bonus points on your first ticket, and news as RevelUp grows.</p>
            </div>

            {sent ? (
              <div className="flex flex-col justify-center rounded-3xl bg-mist p-8" role="status">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-red text-white"><Icon name="check" /></span>
                <p className="mt-5 font-display text-2xl font-bold">Thanks for your interest!</p>
                <p className="mt-2 text-smoke">This is a preview, so sign-ups aren't saved yet. They'll open when the pilot launches.</p>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-4">
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-sm font-semibold">Your name</label>
                  <input id="name" required autoComplete="name" className="h-12 w-full rounded-2xl border border-line bg-white px-4 outline-none transition focus:border-ink" />
                </div>
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">Email</label>
                  <input id="email" type="email" required autoComplete="email" className="h-12 w-full rounded-2xl border border-line bg-white px-4 outline-none transition focus:border-ink" />
                </div>
                <fieldset>
                  <legend className="mb-1.5 text-sm font-semibold">I'm interested in</legend>
                  <div className="flex flex-wrap gap-2">
                    {['Going to events', 'Hosting events', 'Partnering or investing'].map((r) => (
                      <label key={r} className={`cursor-pointer rounded-full border px-4 py-2.5 text-sm font-medium transition ${role === r ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink'}`}>
                        <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
                        {r}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <button type="submit" className="btn-red w-full">Join the waitlist</button>
              </form>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
