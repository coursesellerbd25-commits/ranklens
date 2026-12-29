import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Lightbulb,
  Search,
  Target,
} from "lucide-react";

import { PageHeader, Prose, SiteShell } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About RankLens — Making SEO More Actionable" },
      {
        name: "description",
        content:
          "Discover RankLens, an independently built SEO auditing platform combining website performance audits, Google Search Console insights, GA4 analytics and local SEO checks.",
      },
      { property: "og:title", content: "About RankLens" },
      {
        property: "og:description",
        content:
          "Learn why RankLens exists and how it helps make SEO analysis more organised, understandable and actionable.",
      },
      { property: "og:url", content: "/about" },
    ],
    links: [{ rel: "canonical", href: "/about" }],
  }),
  component: AboutPage,
});

const PRINCIPLES = [
  {
    icon: Search,
    title: "Clarity over complexity",
    description:
      "SEO data can be overwhelming. RankLens aims to present important findings in a way that is easier to understand and act on.",
  },
  {
    icon: Target,
    title: "Actionable recommendations",
    description:
      "A score alone isn't enough. Useful analysis should help identify issues, understand their impact and decide what to improve next.",
  },
  {
    icon: BarChart3,
    title: "Data-informed decisions",
    description:
      "Use available performance and analytics data to understand website visibility and identify opportunities for improvement.",
  },
  {
    icon: Activity,
    title: "Consistent workflows",
    description:
      "Organise audits, review previous results and make SEO analysis more repeatable instead of starting from scratch every time.",
  },
];

function AboutPage() {
  return (
    <SiteShell>
      <PageHeader
        eyebrow="About RankLens"
        title="Making SEO analysis easier to understand and act on"
        description="RankLens is an independently built SEO auditing platform designed to bring website performance, search visibility, analytics and local SEO checks into one practical workspace."
      >
        <Button asChild>
          <Link to="/features">
            Explore features
            <ArrowRight className="ml-2 size-4" />
          </Link>
        </Button>
      </PageHeader>

      {/* Mission */}
      <section className="container-page py-16">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              The idea behind RankLens
            </p>

            <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
              SEO tools should help answer the question: what should I improve next?
            </h2>

            <div className="mt-5 space-y-4 text-muted-foreground">
              <p>
                Website owners, freelancers and SEO professionals regularly
                work with information scattered across different platforms.
                Performance scores, search queries, traffic reports and local
                business profile information each tell part of the story.
              </p>

              <p>
                Understanding those signals and turning them into a clear
                action plan takes time. RankLens aims to make that process
                more organised by bringing useful SEO data and auditing
                workflows together.
              </p>

              <p>
                The goal isn't to replace professional SEO judgement. It's
                to make the research, review and reporting process more
                efficient.
              </p>
            </div>
          </div>

          <Card className="border-border">
            <CardContent className="p-7">
              <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Lightbulb className="size-6" />
              </div>

              <h3 className="mt-5 font-display text-xl font-semibold">
                The RankLens approach
              </h3>

              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Collect useful information. Understand what it means.
                Identify opportunities. Turn findings into practical
                next steps.
              </p>

              <div className="mt-6 space-y-3">
                {[
                  "Review website and SEO data",
                  "Identify issues and opportunities",
                  "Prioritise improvements",
                  "Keep audit results organised",
                ].map((step) => (
                  <div key={step} className="flex items-center gap-3 text-sm">
                    <CheckCircle2 className="size-4 shrink-0 text-primary" />
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Capabilities */}
      <section className="border-y border-border bg-surface-subtle py-16">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              What it brings together
            </p>

            <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
              Different SEO signals. One workspace.
            </h2>

            <p className="mt-3 text-muted-foreground">
              RankLens combines several practical auditing and reporting
              capabilities to help users understand different parts of
              website and local search performance.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: "Website performance",
                description:
                  "Use Google PageSpeed Insights to review performance results and technical recommendations.",
              },
              {
                title: "Search visibility",
                description:
                  "Connect Google Search Console to review clicks, impressions, average position and CTR.",
              },
              {
                title: "Website analytics",
                description:
                  "Connect GA4 properties and review available website analytics reports.",
              },
              {
                title: "SEO opportunities",
                description:
                  "Use Search Console performance data to identify potential ranking and CTR improvements.",
              },
              {
                title: "Local SEO audits",
                description:
                  "Evaluate Google Business Profile information through a structured, weighted audit checklist.",
              },
              {
                title: "Audit reporting",
                description:
                  "Keep audit findings organised and create printable reports for review and client discussions.",
              },
            ].map((item) => (
              <Card key={item.title} className="h-full">
                <CardContent className="p-6">
                  <h3 className="font-display font-semibold">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="mt-8 text-center">
            <Button asChild variant="outline">
              <Link to="/features">
                See all features
                <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Principles */}
      <section className="container-page py-16">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Product principles
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
            What guides the product
          </h2>

          <p className="mt-3 text-muted-foreground">
            The focus is on building a useful tool rather than adding
            complexity for the sake of having more features.
          </p>
        </div>

        <div className="mt-9 grid gap-6 sm:grid-cols-2">
          {PRINCIPLES.map((principle) => {
            const Icon = principle.icon;

            return (
              <Card key={principle.title} className="h-full">
                <CardContent className="flex gap-4 p-6">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </div>

                  <div>
                    <h3 className="font-display font-semibold">
                      {principle.title}
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {principle.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* What RankLens doesn't promise */}
      <section className="border-y border-border bg-surface-subtle py-16">
        <div className="container-page">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display text-2xl font-semibold">
              What RankLens is — and isn't
            </h2>

            <div className="mt-7 space-y-5 text-sm leading-7 text-muted-foreground">
              <p>
                <strong className="text-foreground">
                  RankLens is an analysis and auditing workspace.
                </strong>{" "}
                It helps users review available data, understand audit
                findings and identify possible improvements.
              </p>

              <p>
                <strong className="text-foreground">
                  It isn't a ranking guarantee.
                </strong>{" "}
                Search rankings depend on many factors, including competition,
                relevance, location and search engine systems. No audit tool
                can guarantee a particular position.
              </p>

              <p>
                <strong className="text-foreground">
                  It isn't a replacement for professional judgement.
                </strong>{" "}
                Recommendations should be evaluated against the website,
                business goals and wider SEO strategy.
              </p>

              <p>
                <strong className="text-foreground">
                  It doesn't claim access to every search platform API.
                </strong>{" "}
                RankLens distinguishes between connected data sources,
                structured manual audits and features that may be developed
                in the future.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Independent product */}
      <section className="container-page py-16">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Independent product
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
            Built independently, with a practical focus
          </h2>

          <Prose>
            <p>
              RankLens is an independently developed software product.
              Its development focuses on practical SEO workflows, useful
              integrations and making technical information easier to
              understand.
            </p>

            <p>
              The product is being developed as a self-service platform
              rather than a managed SEO agency. Users can access its
              available tools and work with their own audit results.
            </p>

            <p>
              If you're evaluating RankLens from a commercial or acquisition
              perspective, the{" "}
              <Link to="/business" className="underline">
                business overview
              </Link>{" "}
              provides more information about the product and its business
              model.
            </p>
          </Prose>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-border bg-surface-subtle py-16">
        <div className="container-page text-center">
          <h2 className="font-display text-2xl font-semibold md:text-3xl">
            Get a clearer view of your SEO performance
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Explore the available RankLens tools and organise your SEO
            auditing workflow.
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to="/auth" search={{ mode: "signup" }}>
                Get started for free
              </Link>
            </Button>

            <Button asChild variant="outline">
              <Link to="/guides">Explore SEO guides</Link>
            </Button>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}