import { useEffect, useRef, useState } from 'react';
import { AUTOMATION, EMAIL, EXPERIENCE, LINKS, SCAN, SKILLS, WORK } from './content';

const LAMPS = [
  ['color', 'Daylight'],
  ['uv', 'UV'],
  ['stress', 'Polarised'],
];

function Lamps({ lamp, onChange }) {
  return (
    <fieldset className="lamps">
      <legend>Change the light</legend>
      {LAMPS.map(([id, label]) => (
        <label key={id}>
          <input type="radio" name="lamp" value={id} checked={lamp === id} onChange={() => onChange(id)} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function Contact() {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState('');
  const subject = name ? `Hello from ${name}` : 'Hello from your site';
  const q = (o) => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const mailto = `mailto:${EMAIL}?${q({ subject, body: message })}`;
  const gmail = `https://mail.google.com/mail/?${q({ view: 'cm', fs: 1, to: EMAIL, su: subject, body: message })}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL);
      setCopied('Copied');
    } catch {
      setCopied('Couldn’t copy. Select the address instead.');
    }
    setTimeout(() => setCopied(''), 2500);
  };
  return (
    <section className="contact" id="contact" data-drag>
      <div className="contact-copy">
        <h2>Show me something hard to measure.</h2>
        <p className="lede">A product to build, a process to automate, or a machine that needs software. Tell me what it should do.</p>
        <p className="address">
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          <button type="button" className="text-button" onClick={copy}>Copy</button>
          <span role="status">{copied}</span>
        </p>
        <form onSubmit={(e) => { e.preventDefault(); window.location.href = mailto; }}>
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </label>
          <label>
            What do you need?
            <textarea rows="4" value={message} onChange={(e) => setMessage(e.target.value)} />
          </label>
          <div className="actions">
            <button type="submit" className="button">Open in mail app</button>
            <a className="button quiet" href={gmail} target="_blank" rel="noreferrer">Open in Gmail</a>
          </div>
        </form>
        <ul className="links">
          <li><a href={LINKS.linkedin} target="_blank" rel="noreferrer">LinkedIn</a></li>
          <li><a href={LINKS.github} target="_blank" rel="noreferrer">GitHub</a></li>
          <li><a href={LINKS.resume} target="_blank" rel="noreferrer">Résumé (PDF)</a></li>
        </ul>
      </div>
    </section>
  );
}

export default function App() {
  const canvas = useRef(null);
  const title = useRef(null);
  const scan = useRef(null);
  const after = useRef(null);
  const contact = useRef(null);
  const work = useRef([]);
  const engine = useRef(null);
  const [lamp, setLamp] = useState('color');
  const [zone, setZone] = useState('hero');
  const [step, setStep] = useState(0);
  const [gl, setGl] = useState('loading');

  const light = zone === 'hero' ? lamp : zone === 'paper' ? 'color' : 'laser';

  useEffect(() => {
    document.documentElement.dataset.light = light;
    engine.current?.setLight(light);
  }, [light, gl]);

  // Which part of the room are we in?
  useEffect(() => {
    let queued = 0;
    const read = () => {
      queued = 0;
      const vh = window.innerHeight;
      const s = scan.current.getBoundingClientRect();
      const at = (el, f) => el.getBoundingClientRect().top < vh * f;
      setZone(at(contact.current, 0.5) ? 'dark' : at(after.current, 0.55) ? 'paper' : s.top < vh * 0.35 ? 'dark' : 'hero');
      const p = Math.min(1, Math.max(0, -s.top / (s.height - vh)));
      setStep(p < 0.3 ? 0 : p < 0.56 ? 1 : 2);
    };
    const onScroll = () => (queued ||= requestAnimationFrame(read));
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(queued);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    let dead = false;
    let scene;
    import('./gl/scene')
      .then(async ({ createScene }) => {
        if (dead) return;
        scene = createScene(canvas.current, {
          reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          onReady: () => !dead && setGl('ready'),
        });
        engine.current = scene;
        await scene.start({
          title: title.current, scan: scan.current, shapes: work.current,
          after: after.current, contact: contact.current,
        });
        if (dead) scene.dispose();
      })
      .catch(() => !dead && setGl('off'));
    return () => {
      dead = true;
      engine.current = null;
      scene?.dispose();
    };
  }, []);

  return (
    <div className={`page gl-${gl}`}>
      <a className="skip" href="#work">Skip to work</a>
      <canvas ref={canvas} className="stage" aria-hidden="true" />
      <header className="bar">
        <a href="#top" className="home">Meet Kapadia</a>
        <nav aria-label="Main">
          <a href="#work">Work</a>
          <a href="#automation">Automation</a>
          <a href="#experience" className="wide-only">Experience</a>
          <a href="#contact">Contact</a>
        </nav>
      </header>

      <main>
        <section className="hero" id="top" data-drag>
          <h1 ref={title}>
            <span data-line>Meet</span> <span data-line>Kapadia</span>
          </h1>
          <div className="hero-foot">
            <p>
              Software engineer in Bengaluru. I’ve built billing for a kitchenware shop, onboarding for a fintech,
              and a scanner that measures diamonds.
            </p>
            <Lamps lamp={lamp} onChange={setLamp} />
          </div>
        </section>

        <section className="scan" ref={scan} aria-label="The diamond scanner">
          <div className="scan-pin">
            {SCAN.map((s, i) => (
              <div key={s.title} className="scan-step" data-on={step === i || undefined}>
                <h2>{s.title}</h2>
                <p>{s.body}</p>
                {s.note && <p className="note">{s.note}</p>}
              </div>
            ))}
          </div>
        </section>

        <div id="work">
          {WORK.map((w, i) => (
            <article key={w.name} className="project" ref={(el) => (work.current[i] = el)}>
              <div className="project-copy">
                <p className="kind">{w.kind}</p>
                <h2>{w.name}</h2>
                <p className="lede">{w.lead}</p>
                <p>{w.body}</p>
                <p>{w.proof}</p>
                <p className="note">{w.tech}</p>
                {w.links && (
                  <p className="actions">
                    {w.links.map(([t, href]) => (
                      <a key={href} href={href} target="_blank" rel="noreferrer" className="button quiet">{t}</a>
                    ))}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="paper" ref={after}>
          <section id="automation" className="automation">
            <h2>AI and automation, set up for your business.</h2>
            <p className="lede">I find the step your team repeats all day and build the system that does it.</p>
            <ul>
              {AUTOMATION.map((a) => (
                <li key={a.title}>
                  <h3>{a.title}</h3>
                  <p>{a.body}</p>
                  <p className="note">{a.href ? <a href={a.href} target="_blank" rel="noreferrer">{a.from}</a> : a.from}</p>
                </li>
              ))}
            </ul>
          </section>

          <section id="experience" className="experience">
            <h2>Experience</h2>
            <ol>
              {EXPERIENCE.map(([when, where, what, body]) => (
                <li key={where}>
                  <span className="when">{when}</span>
                  <div>
                    <h3>{where}</h3>
                    <p className="note">{what}</p>
                  </div>
                  <p>{body}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="skills">
            <h2>What I work with</h2>
            <dl>
              {SKILLS.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <p className="note">AWS Academy graduate: Cloud Foundations and Data Engineering.</p>
          </section>
        </div>

        <div ref={contact}><Contact /></div>
      </main>
    </div>
  );
}
