"use client";

import Image from "next/image";
import type { ReactNode } from "react";

const EMAIL = "fashton502@gmail.com";

interface HeaderSectionProps {
  copied: boolean;
  /** Visual banner rendered above the name. */
  banner?: ReactNode;
}

const before = [
  "Started a marketing company at 15",
  "Founded The Codepreneur Network to teach coding and entrepreneurship across South America"
];

function OutLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline underline-offset-2 transition-colors hover:text-text"
    >
      {children}
    </a>
  );
}

function Row({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2 pl-3 transition-transform duration-200 hover:translate-x-1">
      <span aria-hidden className="ml-1 text-[0.65rem]">↳</span>
      <span>{children}</span>
    </li>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="space-y-1">
      <h2 className="font-mono text-[0.78rem] italic text-[color:var(--text-soft)]">{label}</h2>
      <ul className="space-y-0.5">{children}</ul>
    </section>
  );
}

export function HeaderSection({ copied, banner }: HeaderSectionProps) {
  return (
    <header id="header" className="relative space-y-3 pt-12" aria-labelledby="header-title">
      {banner}

      <div>
        <h1 id="header-title" className="text-[1.55rem] font-semibold tracking-tight text-text sm:text-[1.7rem]">
          Fabian Ashton
        </h1>
        <div className="mt-2 max-w-[62ch] space-y-2 text-[0.95rem] leading-relaxed text-[color:var(--text-body)]">
          <p>
            I&apos;m a freshman at{" "}
            <span className="whitespace-nowrap">
              <Image src="/penn-shield.png" alt="" width={14} height={16} className="mr-1 inline align-[-0.15em]" draggable={false} />
              Penn
            </span>{" "}
            interested in open source software, the web, physical AI, and low-level systems.
          </p>
          <p>I care about hard problems whose solutions move humanity forward.</p>
        </div>
      </div>

      <div className="space-y-3 text-[0.85rem] leading-relaxed text-[color:var(--text-body)]">
        <Group label="currently">
          <Row>Incoming @ AWS, Summer 2027</Row>
          <Row>
            Working on <OutLink href="https://tryhubble.org">edtech</OutLink> products
          </Row>
        </Group>
        <Group label="before">{before.map((text) => <Row key={text}>{text}</Row>)}</Group>
      </div>

      <p className="inline-flex items-center gap-2 text-[0.88rem] text-muted">
        Press
        <kbd className="rounded-md border border-border bg-panel2 px-1.5 py-0.5 font-mono text-[0.65rem] text-[color:var(--text-kbd)]">C</kbd>
        to copy my email
        <span role="status" className="text-accent">{copied ? "(copied)" : ""}</span>
      </p>
    </header>
  );
}

export const headerSectionMeta = {
  id: "header",
  title: "Header"
};

export const siteEmail = EMAIL;
