import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Gauge,
  Lightbulb,
  MapPinned,
  Search,
  ShieldCheck,
  Target,
} from "lucide-react";

import { PageHeader, SiteShell } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CHECKS } from "@/lib/audit/engine";
import { AUDIT_CATEGORIES } from "@/lib/audit/types";

export const Route = createFileRoute("/features")({
  head: () => ({
    meta: [
      { title: "Features — SEO Auditing & Insights | RankLens" },
      {
        name: "description",
        content:
          "Explore RankLens features: website performance audits, Google Search Console insights, GA4 analytics, SEO opportunities, Google Business Profile audits and client-ready reports.",
      },
      { property: "og:title", content: "Features — RankLens" },
      {
        property: "og:description",
        content:
          "A practical SEO auditing workspace for website performance, search visibility, analytics and local business profile audits.",
      },
      { property: "og:url", content: "/features" },
    ],
    links: [{ rel: "canonical", href: "/features" }],
  }),
  component: FeaturesPage,
});

const CORE_FEATURES = [
  {
    icon: Gauge,
    title: "Website Performance Audits",
    body: "Evaluate website performance with Google PageSpeed Insights. Review performance scores, identify technical issues and get actionable recommendations for improvement.",
    points: [
      "PageSpeed performance results",
      "Technical performance recommendations",
      "Website audit history",
    ],
  },
  {
    icon: Search,
    title: "Google Search Console",
    body: "Connect Google Search Console to understand how a website performs in Google Search and identify opportunities to improve organic visibility.",
    points: [
      "Search clicks and impressions",
      "Average position and click-through rate",
      "Search performance trends",
    ],
  },
  {
    icon: BarChart3,
    title: "Google Analytics 4",
    body: "Connect a GA4 property and review website analytics to better understand traffic and visitor engagement.",
    points: [
      "GA4 property connection",
      "Property selection",
      "Analytics reporting",
    ],
  },
  {
    icon: Lightbulb,
    title: "SEO Opportunities",
    body: "Turn Search Console performance data into practical SEO opportunities. Identify pages that may benefit from better rankings, improved click-through rates and content optimisation.",
    points: [
      "Low CTR opportunities",
      "Ranking improvement opportunities",
      "Prioritised SEO recommendations",
    ],
  },
  {
    icon: MapPinned,
    title: "Google Business Profile Audits",
    body: "Evaluate local business profile completeness using a weighted audit system. Identify missing information and optimisation opportunities across important local SEO factors.",
    points: [
      "Profile completeness checks",
      "Categories and business information",
      "Reviews, photos and activity checks",
    ],
  },
  {
    icon: FileText,
    title: "Audit Reports",
    body: "Keep audit results organised and turn findings into reports that are easier to review, share and discuss with clients.",
    points: [
      "Saved audit history",
      "Printable reports",
      "Actionable findings",
    ],
  },
];

const WORKSPACE_FEATURES = [
  {
    icon: Target,
    title: "Transparent scoring",
    body: "Understand how audit scores are calculated. The Google Business Profile audit uses weighted checks rather than unexplained scores.",
  },
  {
    icon: ClipboardCheck,
    title: "Prioritised recommendations",
    body: "Review audit findings and focus on issues that deserve attention instead of working through an unstructured list.",
  },
  {
    icon: Activity,
    title: "Audit history",
    body: "Keep previous audit results available so you can review changes and monitor progress over time.",
  },
  {
    icon: ShieldCheck,
    title: "Account workspace",
    body: "Access your connected Google services and saved audit information from your RankLens account.",
  },
];

function FeaturesPage() {
  const totalWeight = CHECKS.reduce((sum, check) => sum + check.weight, 0);

  return (
    <SiteShell>
      <PageHeader
        eyebrow="RankLens capabilities"
        title="Everything you need to understand your SEO performance"
        description="RankLens brings website performance audits, search visibility data, analytics and local SEO checks into one practical workspace."
      >
        <Button asChild>
          <Link to="/auth" search={{ mode: "signup" }}>
            Get started for free
          </Link>
        </Button>

        <Button asChild variant="outline">
          <Link to="/sample-report">View sample report</Link>
        </Button>
      </PageHeader>

      {/* Core features */}
      <section className="container-page py-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Core capabilities
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
            A practical SEO auditing toolkit
          </h2>

          <p className="mt-3 text-muted-foreground">
            From technical website performance to organic search insights,
            RankLens helps organise important SEO information and identify
            areas that need attention.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {CORE_FEATURES.map((feature) => {
            const Icon = feature.icon;

            return (
              <Card key={feature.title} className="h-full">
                <CardContent className="flex h-full flex-col p-6">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </div>

                  <h3 className="mt-5 font-display text-lg font-semibold">
                    {feature.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {feature.body}
                  </p>

                  <ul className="mt-5 space-y-2">
                    {feature.points.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2 text-sm"
                      >
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Workspace features */}
      <section className="border-y border-border bg-surface-subtle py-16">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Built for everyday SEO work
            </p>

            <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
              More than a collection of audit scores
            </h2>

            <p className="mt-3 text-muted-foreground">
              Keep findings organised, understand recommendations and make
              your SEO workflow easier to manage.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKSPACE_FEATURES.map((feature) => {
              const Icon = feature.icon;

              return (
                <Card key={feature.title} className="h-full">
                  <CardContent className="p-5">
                    <Icon className="size-6 text-primary" />

                    <h3 className="mt-4 font-display font-semibold">
                      {feature.title}
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      {feature.body}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Google Business Profile checklist */}
      <section className="container-page py-16">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Local SEO audit engine
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
            Explore the Google Business Profile checklist
          </h2>

          <p className="mt-3 text-muted-foreground">
            RankLens uses weighted checks across {AUDIT_CATEGORIES.length}{" "}
            categories. Each check contributes to the overall audit score,
            helping make the results easier to understand and explain.
          </p>

          <p className="mt-3 text-sm text-muted-foreground">
            Total available weight:{" "}
            <span className="font-semibold text-foreground">
              {totalWeight} points
            </span>
            {" · "}
            {CHECKS.length} checks
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          {AUDIT_CATEGORIES.map((category) => {
            const categoryChecks = CHECKS.filter(
              (check) => check.category === category
            );

            const categoryWeight = categoryChecks.reduce(
              (sum, check) => sum + check.weight,
              0
            );

            return (
              <div key={category}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold">
                    {category}
                  </h3>

                  <span className="text-xs text-muted-foreground">
                    {categoryWeight} points
                  </span>
                </div>

                <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card">
                  {categoryChecks.map((check) => (
                    <li
                      key={check.key}
                      className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
                    >
                      <span>{check.label}</span>

                      <span className="shrink-0 font-medium text-muted-foreground">
                        {check.weight} pts
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border bg-surface-subtle py-16">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-2xl font-semibold md:text-3xl">
              Make your next SEO audit more actionable
            </h2>

            <p className="mt-3 text-muted-foreground">
              Bring performance data, search insights and local SEO findings
              into one workspace with RankLens.
            </p>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Button asChild>
                <Link to="/auth" search={{ mode: "signup" }}>
                  Create your account
                </Link>
              </Button>

              <Button asChild variant="outline">
                <Link to="/faq">Explore FAQs</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}