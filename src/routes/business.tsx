import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Code2,
  Gauge,
  Lightbulb,
  MapPinned,
  Search,
  ShieldCheck,
} from "lucide-react";

import { PageHeader, Prose, SiteShell } from "@/components/site/SiteShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CHECKS } from "@/lib/audit/engine";

export const Route = createFileRoute("/business")({
  head: () => ({
    meta: [
      { title: "Business Overview & Acquisition Information — RankLens" },
      {
        name: "description",
        content:
          "Explore RankLens as a software acquisition opportunity: product capabilities, technology, integrations, operating requirements, business model and growth opportunities.",
      },
      {
        property: "og:title",
        content: "Business Overview — RankLens",
      },
      {
        property: "og:description",
        content:
          "An overview of RankLens, its current capabilities, technology, operating model and potential for future growth.",
      },
      {
        property: "og:url",
        content: "/business",
      },
    ],
    links: [{ rel: "canonical", href: "/business" }],
  }),
  component: BusinessPage,
});

const PRODUCT_CAPABILITIES = [
  {
    icon: Gauge,
    title: "Website performance audits",
    status: "Implemented",
    description:
      "Google PageSpeed Insights integration for website performance results and technical recommendations.",
  },
  {
    icon: Search,
    title: "Google Search Console",
    status: "Implemented",
    description:
      "Google OAuth connection, property verification and selection, search performance reporting and SEO data.",
  },
  {
    icon: BarChart3,
    title: "Google Analytics 4",
    status: "Implemented",
    description:
      "Google OAuth integration, GA4 property selection and analytics reporting.",
  },
  {
    icon: Lightbulb,
    title: "SEO Opportunities",
    status: "Implemented",
    description:
      "GSC-powered analysis that identifies potential ranking improvements, low-CTR pages and optimisation opportunities.",
  },
  {
    icon: MapPinned,
    title: "Google Business Profile audits",
    status: "Implemented",
    description: `${CHECKS.length} weighted checks for structured local business profile evaluation and prioritised recommendations.`,
  },
  {
    icon: Activity,
    title: "Audit reporting",
    status: "Implemented",
    description:
      "Saved audit results, audit history and printable reports for reviewing findings.",
  },
];

const GROWTH_OPPORTUNITIES = [
  {
    title: "Google Business Profile API",
    description:
      "Explore official API integration to reduce manual data collection for eligible business profiles.",
  },
  {
    title: "Google Places and local SEO",
    description:
      "Add location-based business discovery and local search research capabilities.",
  },
  {
    title: "Backlink and competitor analysis",
    description:
      "Integrate an appropriate third-party data provider to expand website and competitor analysis.",
  },
  {
    title: "Multi-client workspace",
    description:
      "Build dedicated client workspaces, project organisation and account-level reporting for agencies.",
  },
  {
    title: "Scheduled monitoring",
    description:
      "Introduce scheduled audits, performance alerts and email notifications for ongoing SEO monitoring.",
  },
  {
    title: "Agency and team plans",
    description:
      "Develop subscription tiers, team seats, client limits and white-label reporting.",
  },
];

function BusinessPage() {
  return (
    <SiteShell>
      <PageHeader
        eyebrow="Business & acquisition overview"
        title="A closer look at the RankLens software business"
        description="An overview of the product, its current capabilities, technology, operating requirements and opportunities for a new owner."
      >
        <Button asChild>
          <Link to="/contact">
            Contact about RankLens
            <ArrowRight className="ml-2 size-4" />
          </Link>
        </Button>
      </PageHeader>

      {/* Business disclosure */}
      <section className="container-page pt-10">
        <Alert>
          <AlertTitle>Early-stage software product</AlertTitle>
          <AlertDescription>
            RankLens is a newly developed product without an established
            customer base, recurring revenue or verified commercial
            performance history. No revenue projections, customer
            acquisition figures or profitability claims are being made.
            The opportunity is to acquire and develop an existing software
            product and its codebase.
          </AlertDescription>
        </Alert>
      </section>

      {/* Product overview */}
      <section className="container-page py-16">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Product overview
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
            An SEO auditing and performance insights platform
          </h2>

          <p className="mt-4 leading-7 text-muted-foreground">
            RankLens is designed to help website owners, freelancers and
            digital marketing agencies organise SEO analysis across
            different data sources. It combines website performance
            auditing, search visibility reporting, analytics integrations,
            SEO opportunity analysis and local business profile audits.
          </p>

          <p className="mt-4 leading-7 text-muted-foreground">
            Rather than functioning as a managed SEO service, RankLens
            provides a self-service software workspace. Users can connect
            supported Google services, review available data, run audits
            and work with the resulting recommendations.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PRODUCT_CAPABILITIES.map((feature) => {
            const Icon = feature.icon;

            return (
              <Card key={feature.title} className="h-full">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon className="size-5" />
                    </div>

                    <span className="text-xs font-medium text-muted-foreground">
                      {feature.status}
                    </span>
                  </div>

                  <h3 className="mt-5 font-display font-semibold">
                    {feature.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <p className="mt-5 text-xs leading-5 text-muted-foreground">
          Feature availability depends on account configuration, connected
          Google properties, API permissions and applicable platform limits.
        </p>
      </section>

      {/* Target audience */}
      <section className="border-y border-border bg-surface-subtle py-16">
        <div className="container-page">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Target market
            </p>

            <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
              Who could benefit from RankLens?
            </h2>

            <p className="mt-3 text-muted-foreground">
              The product is positioned for people and organisations that
              regularly evaluate website and local search performance.
            </p>
          </div>

          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {[
              {
                title: "SEO freelancers",
                description:
                  "Independent consultants who need repeatable auditing workflows and clear recommendations for client projects.",
              },
              {
                title: "Digital marketing agencies",
                description:
                  "Small and growing agencies that want to centralise selected SEO data and standardise parts of their reporting process.",
              },
              {
                title: "Website owners",
                description:
                  "Businesses that want a more organised way to review website performance, search visibility and local SEO.",
              },
            ].map((audience) => (
              <Card key={audience.title} className="h-full">
                <CardContent className="p-6">
                  <h3 className="font-display font-semibold">
                    {audience.title}
                  </h3>

                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {audience.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Business model */}
      <section className="container-page py-16">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Commercial model
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
            A self-service SaaS foundation
          </h2>

          <Prose>
            <p>
              RankLens has been developed around a self-service software
              model. Users access the platform through an account and use
              its available auditing, reporting and connected-data features.
            </p>

            <p>
              The current product does not have an established paid
              subscription business or proven recurring revenue. Its
              monetisation strategy remains an opportunity for a future
              operator.
            </p>

            <p>Potential commercial models include:</p>

            <ul>
              <li>
                Monthly and annual subscriptions for individual SEO
                professionals.
              </li>
              <li>
                Higher-tier agency plans with additional projects, clients
                and team members.
              </li>
              <li>
                Usage-based pricing for audits or selected reporting
                features.
              </li>
              <li>
                White-label reporting and agency-oriented functionality.
              </li>
              <li>
                Optional services or professional audit packages.
              </li>
            </ul>

            <p>
              These are potential business directions, not currently
              established revenue streams.
            </p>
          </Prose>
        </div>
      </section>

      {/* Technology */}
      <section className="border-y border-border bg-surface-subtle py-16">
        <div className="container-page">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Technology and infrastructure
            </p>

            <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
              Built with a modern TypeScript stack
            </h2>

            <p className="mt-3 text-muted-foreground">
              The application uses a modern web development stack with
              managed hosting, database infrastructure and external
              integrations.
            </p>
          </div>

          <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                title: "Frontend and application",
                icon: Code2,
                items: [
                  "React 19",
                  "TypeScript",
                  "TanStack Start and Router",
                  "Vite and Bun tooling",
                  "Tailwind CSS and shadcn/ui",
                ],
              },
              {
                title: "Database and authentication",
                icon: ShieldCheck,
                items: [
                  "Supabase",
                  "PostgreSQL",
                  "Supabase authentication",
                  "Row-level security",
                  "Server-side data access",
                ],
              },
              {
                title: "Integrations and deployment",
                icon: Activity,
                items: [
                  "Google PageSpeed Insights API",
                  "Google Search Console API",
                  "Google Analytics Data API",
                  "Google OAuth",
                  "Vercel deployment",
                ],
              },
            ].map((group) => {
              const Icon = group.icon;

              return (
                <Card key={group.title} className="h-full">
                  <CardContent className="p-6">
                    <Icon className="size-6 text-primary" />

                    <h3 className="mt-4 font-display font-semibold">
                      {group.title}
                    </h3>

                    <ul className="mt-4 space-y-3">
                      {group.items.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2 text-sm text-muted-foreground"
                        >
                          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Operations */}
      <section className="container-page py-16">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Operating requirements
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
            What does running RankLens involve?
          </h2>

          <Prose>
            <p>
              RankLens is designed as a self-service application, so normal
              audit and reporting workflows are handled by the software
              rather than requiring manual service delivery.
            </p>

            <h3>Infrastructure and maintenance</h3>
            <ul>
              <li>
                Maintain the application deployment and hosting
                configuration.
              </li>
              <li>
                Maintain the Supabase database, authentication setup and
                access policies.
              </li>
              <li>
                Monitor application errors, API availability and
                integration behaviour.
              </li>
              <li>
                Maintain environment variables, OAuth credentials and
                external API configuration.
              </li>
              <li>
                Handle customer support, documentation, security updates
                and dependency maintenance.
              </li>
            </ul>

            <h3>External API considerations</h3>
            <p>
              PageSpeed Insights, Search Console and GA4 rely on Google's
              external services. Their availability, quotas, permissions
              and policies are outside RankLens's direct control.
            </p>

            <p>
              Google OAuth configuration and consent-screen requirements
              also need to be maintained, especially when onboarding
              customers beyond a testing environment.
            </p>

            <h3>Operating costs</h3>
            <p>
              Potential costs include domain registration, hosting,
              database usage, storage, email delivery and any paid
              third-party services. External API usage and infrastructure
              costs should be evaluated against the intended customer
              volume and pricing model.
            </p>

            <p>
              Actual monthly operating costs have not been represented
              as a fixed figure here. They depend on the infrastructure
              plans, usage and services selected by the operator.
            </p>
          </Prose>
        </div>
      </section>

      {/* Current limitations */}
      <section className="border-y border-border bg-surface-subtle py-16">
        <div className="container-page">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Current scope
            </p>

            <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
              What is not included as a completed capability
            </h2>

            <p className="mt-3 text-muted-foreground">
              A buyer should distinguish between the current implementation
              and potential future development.
            </p>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              {[
                "Official Google Business Profile API integration",
                "Google Places API integration",
                "Facebook and Instagram API integrations",
                "Backlink database and competitor API integration",
                "Automated scheduled monitoring and alerts",
                "Established subscription and billing infrastructure",
                "Mature multi-client agency management",
                "An established customer or revenue base",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 rounded-lg border border-border bg-card p-4"
                >
                  <span className="mt-1 size-2 shrink-0 rounded-full bg-muted-foreground" />
                  <p className="text-sm text-muted-foreground">{item}</p>
                </div>
              ))}
            </div>

            <p className="mt-5 text-sm text-muted-foreground">
              These items should be treated as potential development areas
              or commercial opportunities, not existing product
              capabilities.
            </p>
          </div>
        </div>
      </section>

      {/* Growth opportunities */}
      <section className="container-page py-16">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Future potential
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
            Where a new owner could take it
          </h2>

          <p className="mt-3 text-muted-foreground">
            The existing foundation provides several possible directions
            for product development and market expansion.
          </p>
        </div>

        <div className="mt-9 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {GROWTH_OPPORTUNITIES.map((opportunity) => (
            <Card key={opportunity.title} className="h-full">
              <CardContent className="p-6">
                <h3 className="font-display font-semibold">
                  {opportunity.title}
                </h3>

                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {opportunity.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* SEO and marketing */}
      <section className="border-y border-border bg-surface-subtle py-16">
        <div className="container-page">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-primary">
              Audience development
            </p>

            <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
              Opportunities for organic and direct acquisition
            </h2>

            <Prose>
              <p>
                RankLens operates in a market where potential users
                actively research SEO tools, website auditing software,
                search performance and local SEO optimisation.
              </p>

              <p>
                Its existing public website includes dedicated product
                pages, SEO guides and page-level metadata. These provide
                a foundation for a content-led acquisition strategy.
              </p>

              <p>Potential marketing channels include:</p>

              <ul>
                <li>
                  SEO-focused educational content and practical guides.
                </li>
                <li>
                  Direct outreach to SEO freelancers and small agencies.
                </li>
                <li>
                  Partnerships with web design and digital marketing
                  businesses.
                </li>
                <li>
                  Product demonstrations and sample audit reports.
                </li>
                <li>
                  Relevant software directories and industry communities.
                </li>
              </ul>

              <p>
                These are possible acquisition channels. No organic
                traffic growth, search rankings or conversion results
                are being claimed.
              </p>
            </Prose>
          </div>
        </div>
      </section>

      {/* Acquisition information */}
      <section className="container-page py-16">
        <div className="mx-auto max-w-3xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">
            Acquisition information
          </p>

          <h2 className="mt-3 font-display text-2xl font-semibold md:text-3xl">
            What could be included in a transfer?
          </h2>

          <Prose>
            <p>
              Subject to the final sale agreement and transfer
              arrangements, a potential acquisition could include:
            </p>

            <ul>
              <li>
                The RankLens application source code and repository.
              </li>
              <li>
                Database schema, migrations and relevant application
                configuration.
              </li>
              <li>
                User interface components and design system.
              </li>
              <li>
                Existing product pages, guides and application content.
              </li>
              <li>
                Project documentation and setup instructions.
              </li>
              <li>
                Domain and deployment assets, if expressly included in
                the agreement.
              </li>
            </ul>

            <p>
              Third-party services, Google Cloud projects, OAuth
              credentials, Supabase projects, hosting accounts and
              other external accounts may require separate ownership
              transfers or fresh configuration. Their transferability
              should be confirmed individually.
            </p>

            <p>
              No passwords, private keys or production credentials
              should be transferred through public communication
              channels.
            </p>
          </Prose>

          <Card className="mt-10">
            <CardContent className="p-7 md:p-9">
              <h3 className="font-display text-xl font-semibold">
                Interested in discussing RankLens?
              </h3>

              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                For acquisition questions, technical discussions or
                additional product information, get in touch through
                the contact page.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild>
                  <Link to="/contact">
                    Contact about RankLens
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>

                <Button asChild variant="outline">
                  <Link to="/features">Explore product features</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </SiteShell>
  );
}