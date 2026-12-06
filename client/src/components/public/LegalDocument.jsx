import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import PublicLayout from "./PublicLayout";
import Icon from "../ui/Icon";
import "../../styles/legal.css";

export default function LegalDocument({ title, updated, sections, related, children }) {
  const [active, setActive] = useState(sections[0].id);
  const mobileContents = useRef(null);

  useEffect(() => {
    let frame;
    function updateCurrentSection() {
      let current = sections[0].id;
      for (const section of sections) {
        if (document.getElementById(section.id)?.getBoundingClientRect().top <= 140) current = section.id;
      }
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) current = sections.at(-1).id;
      setActive(current);
    }
    function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(updateCurrentSection); }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, [sections]);

  useEffect(() => {
    let frame;
    function followHash(event) {
      const id = window.location.hash.slice(1);
      if (!sections.some(section => section.id === id)) return;
      setActive(id);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = document.getElementById(id);
        if (!event) target?.scrollIntoView({ block: "start", behavior: "instant" });
        target?.focus({ preventScroll: true });
      });
    }
    followHash();
    window.addEventListener("hashchange", followHash);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("hashchange", followHash); };
  }, [sections]);

  function contentsLinks() {
    return <nav aria-label={`${title} contents`}>{sections.map(section => <a key={section.id} href={`#${section.id}`} aria-current={active === section.id ? "location" : undefined} onClick={() => {
      setActive(section.id);
      if (mobileContents.current) mobileContents.current.open = false;
    }}>{section.title}</a>)}</nav>;
  }

  return <PublicLayout className="vd-public--legal">
    <main id="public-main" className="vd-legal" tabIndex={-1}>
      <header className="vd-legal__heading"><h1 id="document-title">{title}</h1><p>{updated}</p></header>
      <div className="vd-legal__layout">
        <aside className="vd-legal__contents">
          <p>Contents</p>{contentsLinks()}
          <Link className="vd-legal__related" to={related.path}>{related.label}<Icon name="arrow" size={17} /></Link>
        </aside>
        <details className="vd-legal__mobile-contents" ref={mobileContents}>
          <summary>Contents<Icon name="chevron" size={18} /></summary>{contentsLinks()}
        </details>
        <article className="vd-legal__article" aria-labelledby="document-title">
          {children}
          <footer className="vd-legal__article-footer"><Link to="/">← Back to Home</Link><Link to={related.path}>View {related.label} →</Link></footer>
        </article>
      </div>
    </main>
  </PublicLayout>;
}
