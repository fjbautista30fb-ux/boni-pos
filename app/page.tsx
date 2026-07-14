import Link from "next/link";

import { Button } from "@/components/ui/button";

const highlights = [
  {
    title: "Sell fast",
    body: "Ring up items at the counter without slowing down your line.",
  },
  {
    title: "Track stock",
    body: "Keep products and prices updated so every sale stays accurate.",
  },
  {
    title: "See totals",
    body: "Check daily sales and keep an eye on how the store is doing.",
  },
] as const;

export default function Home() {
  return (
    <div className="relative flex min-h-svh flex-col font-sans">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,oklch(0.75_0.12_165_/_0.35),transparent),radial-gradient(ellipse_60%_50%_at_100%_100%,oklch(0.55_0.1_165_/_0.2),transparent),linear-gradient(165deg,oklch(0.985_0.01_165)_0%,oklch(0.97_0.02_106)_45%,oklch(0.94_0.04_165)_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.4] [background-image:linear-gradient(oklch(0.45_0.08_165_/_0.06)_1px,transparent_1px),linear-gradient(90deg,oklch(0.45_0.08_165_/_0.06)_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)]"
      />

      <header className="relative z-20 flex items-center justify-between px-5 py-4 sm:px-8">
        <p className="text-sm font-semibold tracking-wide text-foreground/80">
          My Own POS
        </p>
        <nav aria-label="Primary">
          <Button
            size="sm"
            nativeButton={false}
            render={<Link href="/login" />}
          >
            Log in
          </Button>
        </nav>
      </header>

      <main className="relative z-10 flex flex-1 flex-col">
        <section className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center sm:py-28">
          <p className="mb-4 text-xs font-semibold tracking-[0.28em] text-primary uppercase opacity-0 animate-[fade-up_0.7s_ease-out_0.05s_forwards]">
            Welcome
          </p>
          <h1 className="max-w-xl text-5xl leading-[1.05] font-extrabold tracking-tight text-foreground opacity-0 animate-[fade-up_0.8s_ease-out_0.15s_forwards] sm:text-6xl md:text-7xl">
            My Own POS
          </h1>
          <p className="mt-5 max-w-md text-base text-muted-foreground opacity-0 animate-[fade-up_0.8s_ease-out_0.3s_forwards] sm:text-lg">
            Simple point of sale for your store — products, sales, and daily
            totals in one place.
          </p>
        </section>

        <section className="border-t border-primary/10 px-6 py-16 sm:px-8 sm:py-20">
          <div className="mx-auto max-w-4xl">
            <h2 className="text-center text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Built for the counter
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-center text-sm text-muted-foreground sm:text-base">
              Everything you need to run sales day to day — without extra clutter.
            </p>
            <ul className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {highlights.map((item) => (
                <li key={item.title} className="text-center sm:text-left">
                  <h3 className="text-lg font-bold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
    </div>
  );
}
