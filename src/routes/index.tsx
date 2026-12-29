
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  FileText,
  Gauge,
  Lightbulb,
  MapPinned,
  Search,
  ChartNoAxesCombined,
} from "lucide-react";

import { SiteShell } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AUDIT_CATEGORIES } from "@/lib/audit/types";
import { CHECKS } from "@/lib/audit/engine";
import heroImage from "@/assets/hero-map-lens.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "RankLens — SEO Auditing & Performance Insights" },
      {
        name: "description",
        content:
          "Audit websites and Google Business Profiles, analyze Google Search Console and GA4 performance, and discover actionable SEO opportunities with RankLens.",
      },
      {
        property: "og:title",
        content: "RankLens — SEO Auditing & Performance Insights",
      },
      {
        property: "og:description",
        content:
          "Bring website audits, local SEO checks, search performance, analytics and SEO opportunities together with RankLens.",
      },
      { property: "og:url", content: "/" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "/" }],
  }),
  component: HomePage,
});

const FEATURES = [
  {
    icon: Gauge,
    title: "Website Performance Audits",
    description:
      "Analyze website performance with Google PageSpeed Insights and identify issues affecting loading speed and user experience.",
    label: "PageSpeed Insights",
  },
  {
    icon: Search,
    title: "Google Search Console",
    description:
      "Connect Google Search Console to explore clicks, impressions, click-through rates and average search positions.",
    label: "Search performance",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Google Analytics 4",
    description:
      "Connect your Google account, load accessible GA4 properties, select a property and explore its analytics reports.",
    label: "Traffic analytics",
  },
  {
    icon: Lightbulb,
    title: "SEO Opportunities",
    description:
      "Turn Search Console performance data into actionable optimization opportunities, including low-CTR queries and ranking improvements.",
    label: "GSC-powered insights",
  },
  {
    icon: MapPinned,
    title: "Google Business Profile Audits",
    description:
      `Evaluate business profiles using ${CHECKS.length} weighted local SEO checks across ${AUDIT_CATEGORIES.length} categories.`,
    label: "Local SEO",
  },
  {
    icon: FileText,
    title: "Audit Reports",
    description:
      "Review audit findings, understand recommendations and download PDF reports to share your results.",
    label: "Client reporting",
  },
];

const STEPS = [
  {
    icon: ClipboardList,
    title: "Connect or enter your website",
    description:
      "Start a website audit or connect your Google account to access available Search Console and Analytics properties.",
  },
  {
    icon: BarChart3,
    title: "Explore performance and issues",
    description:
      "Review website performance, search visibility, analytics reports and local business profile audit results.",
  },
  {
    icon: Lightbulb,
    title: "Find what needs improvement",
    description:
      "Use audit findings and SEO opportunities to understand problems and prioritize your next actions.",
  },
];

function HomePage() {
  return (
    <SiteShell>
      {/* Hero */}
      <section className="border-b border-border bg-surface-subtle">
        <div className="container-page grid items-center gap-10 py-14 md:py-20 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              SEO Auditing & Performance Insights
            </p>

            <h1 className="mt-3 text-balance-tight text-4xl font-semibold md:text-5xl">
              Understand your website. Discover your SEO opportunities.
            </h1>

            <p className="mt-5 max-w-xl text-base text-muted-foreground md:text-lg">
              RankLens brings website performance audits, local SEO checks,
              Google Search Console data and Google Analytics 4 reporting
              together to help you understand what needs improvement.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/auth" search={{ mode: "signup" }}>
                  Get started
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>

              <Button asChild size="lg" variant="outline">
                <Link to="/sample-report">See a sample report</Link>
              </Button>
            </div>

            <p className="mt-4 text-sm text-muted-foreground">
              Create an account to run and save audits and connect your Google
              services.
            </p>
          </div>

          <img
            src={heroImage}
            alt="Illustration of a magnifying lens over a city map with business pins"
            width={1600}
            height={1104}
            className="rounded-2xl border border-border shadow-panel"
          />
        </div>
      </section>

      {/* Features */}
      <section className="container-page py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            What RankLens offers
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
            The tools you need to understand SEO performance
          </h2>

          <p className="mt-3 text-muted-foreground">
            Explore website performance, search visibility, visitor analytics
            and local SEO audit results from one platform.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <Card key={feature.title} className="h-full">
              <CardContent className="pt-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                  <feature.icon
                    className="h-5 w-5 text-primary"
                    aria-hidden
                  />
                </div>

                <p className="mt-5 text-xs font-medium uppercase tracking-wide text-primary">
                  {feature.label}
                </p>

                <h3 className="mt-2 font-display text-lg font-semibold">
                  {feature.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {feature.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-border bg-surface-subtle py-16">
        <div className="container-page">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold md:text-3xl">
              How RankLens works
            </h2>

            <p className="mt-3 text-muted-foreground">
              Move from collecting SEO data to understanding problems and
              identifying opportunities.
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <Card key={step.title}>
                <CardContent className="pt-6">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <step.icon className="h-5 w-5" aria-hidden />
                  </div>

                  <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Step {index + 1}
                  </p>

                  <h3 className="mt-2 font-display text-lg font-semibold">
                    {step.title}
                  </h3>

                  <p className="mt-2 text-sm text-muted-foreground">
                    {step.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Local SEO audit details */}
      <section className="container-page py-16">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Local SEO auditing
            </p>

            <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
              Evaluate Google Business Profiles with structured checks
            </h2>

            <p className="mt-4 text-muted-foreground">
              RankLens evaluates business profiles using weighted local
              ranking checks. Each audit produces a score, identifies
              profile issues and provides recommendations for improvement.
            </p>

            <ul className="mt-6 space-y-3">
              {[
                `${CHECKS.length} weighted audit checks`,
                `${AUDIT_CATEGORIES.length} audit categories`,
                "A score from 0–100 and a letter grade",
                "Prioritized failures, warnings and recommendations",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-pass"
                    aria-hidden
                  />
                  <span className="text-sm text-muted-foreground">
                    {item}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-7">
              <Button asChild variant="outline">
                <Link to="/sample-report">
                  Explore a sample audit
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-panel md:p-8">
            <h3 className="font-display text-xl font-semibold">
              What gets checked?
            </h3>

            <p className="mt-2 text-sm text-muted-foreground">
              Every audit evaluates the categories defined in the RankLens
              audit engine.
            </p>

            <ul className="mt-6 space-y-4">
              {AUDIT_CATEGORIES.map((category) => (
                <li
                  key={category}
                  className="flex items-center justify-between gap-4 border-b border-border pb-3 last:border-0 last:pb-0"
                >
                  <span className="text-sm font-medium">{category}</span>

                  <span className="shrink-0 text-sm text-muted-foreground">
                    {CHECKS.filter((check) => check.category === category).length}{" "}
                    checks
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Audience */}
      <section className="border-y border-border bg-surface-subtle py-16">
        <div className="container-page">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold md:text-3xl">
              Built for people working with SEO
            </h2>

            <p className="mt-3 text-muted-foreground">
              RankLens brings useful auditing and reporting tools together
              for different website and local SEO workflows.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[
              {
                title: "SEO consultants",
                description:
                  "Review website performance, search visibility and optimization opportunities.",
              },
              {
                title: "Digital marketing agencies",
                description:
                  "Use structured audits and Google reporting tools to support client SEO work.",
              },
              {
                title: "Business owners",
                description:
                  "Understand website performance and identify areas that need attention.",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-border bg-card p-6"
              >
                <h3 className="font-display text-lg font-semibold">
                  {item.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Guides and CTA */}
      <section className="container-page py-16">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-2xl font-semibold md:text-3xl">
              Learn more about SEO
            </h2>

            <p className="mt-3 text-muted-foreground">
              Explore practical guides and answers to common questions about
              website audits and local search.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild variant="outline">
                <Link to="/guides">Browse the guides</Link>
              </Button>

              <Button asChild variant="ghost">
                <Link to="/faq">Read the FAQ</Link>
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-8 shadow-panel">
            <h2 className="font-display text-2xl font-semibold">
              Start exploring your SEO performance
            </h2>

            <p className="mt-3 text-muted-foreground">
              Create your RankLens account to run audits, review reports and
              connect supported Google services.
            </p>

            <div className="mt-6">
              <Button asChild>
                <Link to="/auth" search={{ mode: "signup" }}>
                  Create your account
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
