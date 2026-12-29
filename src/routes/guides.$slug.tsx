import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock3,
} from "lucide-react";

import { PageHeader, Prose, SiteShell } from "@/components/site/SiteShell";
import { Button } from "@/components/ui/button";
import { findGuide, GUIDES } from "@/content/guides";

export const Route = createFileRoute("/guides/$slug")({
  loader: ({ params }) => {
    const guide = findGuide(params.slug);

    if (!guide) {
      throw notFound();
    }

    return { guide };
  },

  head: ({ loaderData, params }) => {
    if (!loaderData) {
      return {
        meta: [
          { title: "Guide unavailable — RankLens" },
          { name: "robots", content: "noindex" },
        ],
      };
    }

    const { guide } = loaderData;

    return {
      meta: [
        { title: guide.metaTitle },
        {
          name: "description",
          content: guide.description,
        },
        {
          property: "og:title",
          content: guide.metaTitle,
        },
        {
          property: "og:description",
          content: guide.description,
        },
        {
          property: "og:type",
          content: "article",
        },
        {
          property: "og:url",
          content: `/guides/${params.slug}`,
        },
      ],

      links: [
        {
          rel: "canonical",
          href: `/guides/${params.slug}`,
        },
      ],

      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline: guide.title,
            description: guide.description,
            dateModified: guide.updated,
            author: {
              "@type": "Organization",
              name: "RankLens",
            },
            publisher: {
              "@type": "Organization",
              name: "RankLens",
            },
            mainEntityOfPage: {
              "@type": "WebPage",
              "@id": `/guides/${params.slug}`,
            },
          }),
        },
      ],
    };
  },

  notFoundComponent: GuideNotFound,
  component: GuidePage,
});

function GuideNotFound() {
  return (
    <SiteShell>
      <PageHeader
        eyebrow="404 · Guide not found"
        title="That guide doesn't exist"
        description="The article may have been renamed or removed. Explore our other SEO guides instead."
      >
        <Button asChild>
          <Link to="/guides">
            <ArrowLeft className="mr-2 size-4" />
            Browse all guides
          </Link>
        </Button>
      </PageHeader>
    </SiteShell>
  );
}

function GuidePage() {
  const { guide } = Route.useLoaderData();

  const related = guide.related
    .map((slug) => GUIDES.find((item) => item.slug === slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const updatedDate = new Date(guide.updated);

  const formattedDate = updatedDate.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <SiteShell>
      {/* Article header */}
      <PageHeader
        eyebrow="RankLens knowledge centre"
        title={guide.title}
        description={guide.description}
      >
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <Clock3 className="size-4" />
            {guide.readingMinutes} min read
          </span>

          <span>Updated {formattedDate}</span>
        </div>
      </PageHeader>

      {/* Article content */}
      <section className="container-page py-12">
        <div className="mx-auto max-w-3xl">
          <div className="mb-8 flex items-center justify-between gap-4 border-b border-border pb-5">
            <Link
              to="/guides"
              className="inline-flex items-center text-sm text-muted-foreground transition-colors hover:text-primary"
            >
              <ArrowLeft className="mr-2 size-4" />
              All guides
            </Link>

            <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
              <BookOpen className="size-4" />
              SEO resource
            </span>
          </div>

          <Prose>
            <p className="text-base leading-8 text-foreground">
              {guide.intro}
            </p>

            {guide.sections.map((section) => (
              <section key={section.heading}>
                <h2>{section.heading}</h2>

                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}

                {section.bullets && section.bullets.length > 0 && (
                  <ul>
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </Prose>

          {/* Article CTA */}
          <div className="mt-12 rounded-2xl border border-border bg-surface-subtle p-6 md:p-8">
            <h2 className="font-display text-xl font-semibold">
              Put what you've learned into practice
            </h2>

            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              RankLens brings website performance audits, Google Search
              Console insights, GA4 reporting and local SEO checks into one
              workspace. Explore the tools and find areas worth improving.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/auth" search={{ mode: "signup" }}>
                  Get started for free
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>

              <Button asChild variant="outline">
                <Link to="/features">Explore features</Link>
              </Button>
            </div>
          </div>

          {/* Related guides */}
          {related.length > 0 && (
            <div className="mt-14 border-t border-border pt-10">
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">
                Continue learning
              </p>

              <h2 className="mt-2 font-display text-2xl font-semibold">
                Related guides
              </h2>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {related.map((item) => (
                  <Link
                    key={item.slug}
                    to="/guides/$slug"
                    params={{ slug: item.slug }}
                    className="group rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
                  >
                    <h3 className="font-display font-semibold transition-colors group-hover:text-primary">
                      {item.title}
                    </h3>

                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
                      {item.description}
                    </p>

                    <span className="mt-4 inline-flex items-center text-sm font-medium text-primary">
                      Read guide
                      <ArrowRight className="ml-2 size-4" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Back to guides */}
          <div className="mt-12 text-center">
            <Button asChild variant="outline">
              <Link to="/guides">
                <ArrowLeft className="mr-2 size-4" />
                Back to all guides
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}