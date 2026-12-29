import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Clock3,
  Lightbulb,
} from "lucide-react";

import { PageHeader, SiteShell } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GUIDES, PLANNED_TOPICS } from "@/content/guides";

export const Route = createFileRoute("/guides/")({
  head: () => ({
    meta: [
      { title: "SEO Guides & Resources — RankLens" },
      {
        name: "description",
        content:
          "Explore practical SEO guides covering Google Business Profile optimisation, website performance, search visibility, analytics and local SEO.",
      },
      { property: "og:title", content: "SEO Guides & Resources — RankLens" },
      {
        property: "og:description",
        content:
          "Learn practical SEO techniques with straightforward guides from RankLens.",
      },
      { property: "og:url", content: "/guides" },
    ],
    links: [{ rel: "canonical", href: "/guides" }],
  }),
  component: GuidesIndex,
});

function GuidesIndex() {
  return (
    <SiteShell>
      <PageHeader
        eyebrow="Knowledge centre"
        title="Understand SEO. Make better decisions."
        description="Practical, straightforward guides to website performance, Google Search visibility, analytics and local SEO. Learn what matters and how to improve it."
      >
        <Button asChild>
          <Link to="/features">
            Explore RankLens features
            <ArrowRight className="ml-2 size-4" />
          </Link>
        </Button>
      </PageHeader>

      {/* Introduction */}
      <section className="container-page py-12">
        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-5">
            <BookOpen className="size-6 text-primary" />
            <h2 className="mt-4 font-display font-semibold">
              Learn the fundamentals
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Understand important SEO concepts without unnecessary technical
              jargon.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <Lightbulb className="size-6 text-primary" />
            <h2 className="mt-4 font-display font-semibold">
              Find opportunities
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Learn how to recognise performance issues and identify areas
              worth improving.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <Clock3 className="size-6 text-primary" />
            <h2 className="mt-4 font-display font-semibold">
              Take practical action
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Follow clear explanations and actionable steps you can apply
              to real websites and business profiles.
            </p>
          </div>
        </div>
      </section>

      {/* Published guides */}
      <section className="container-page pb-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Published resources
            </p>

            <h2 className="mt-2 font-display text-2xl font-semibold">
              Explore the guides
            </h2>

            <p className="mt-2 text-sm text-muted-foreground">
              Browse our available articles and learn at your own pace.
            </p>
          </div>

          <p className="text-sm text-muted-foreground">
            {GUIDES.length} published {GUIDES.length === 1 ? "guide" : "guides"}
          </p>
        </div>

        {GUIDES.length > 0 ? (
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {GUIDES.map((guide) => (
              <Card key={guide.slug} className="h-full transition-colors hover:border-primary/40">
                <CardContent className="flex h-full flex-col p-6">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <BookOpen className="size-4" />
                    <span>SEO guide</span>
                    <span>·</span>
                    <span>{guide.readingMinutes} min read</span>
                  </div>

                  <h3 className="mt-4 font-display text-lg font-semibold leading-snug">
                    <Link
                      to="/guides/$slug"
                      params={{ slug: guide.slug }}
                      className="transition-colors hover:text-primary"
                    >
                      {guide.title}
                    </Link>
                  </h3>

                  <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">
                    {guide.description}
                  </p>

                  <div className="mt-6 border-t border-border pt-4">
                    <Link
                      to="/guides/$slug"
                      params={{ slug: guide.slug }}
                      className="inline-flex items-center text-sm font-medium text-primary transition-colors hover:underline"
                    >
                      Read guide
                      <ArrowRight className="ml-2 size-4" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-xl border border-dashed border-border p-10 text-center">
            <BookOpen className="mx-auto size-8 text-muted-foreground" />

            <h3 className="mt-4 font-display font-semibold">
              Guides are coming soon
            </h3>

            <p className="mt-2 text-sm text-muted-foreground">
              We're working on practical resources to help you improve your
              SEO workflow.
            </p>
          </div>
        )}
      </section>

      {/* Content roadmap */}
      {PLANNED_TOPICS.length > 0 && (
        <section className="border-t border-border bg-surface-subtle py-16">
          <div className="container-page">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">
                Content roadmap
              </p>

              <h2 className="mt-3 font-display text-2xl font-semibold">
                More topics are on the way
              </h2>

              <p className="mt-3 text-muted-foreground">
                These are planned topics for future guides. They're listed
                here for transparency and aren't published articles yet.
              </p>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {PLANNED_TOPICS.map((topic) => (
                <div
                  key={topic}
                  className="flex items-start gap-3 rounded-lg border border-border bg-card p-4"
                >
                  <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span className="text-sm">{topic}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="container-page py-16">
        <div className="rounded-2xl border border-border bg-card px-6 py-10 text-center md:px-12">
          <h2 className="font-display text-2xl font-semibold">
            Ready to put your SEO knowledge into practice?
          </h2>

          <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
            Explore website performance, search visibility, analytics and
            local SEO auditing tools in RankLens.
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to="/auth" search={{ mode: "signup" }}>
                Get started for free
              </Link>
            </Button>

            <Button asChild variant="outline">
              <Link to="/features">Explore features</Link>
            </Button>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}