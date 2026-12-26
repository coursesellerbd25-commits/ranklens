import type {
  SearchMetric,
  SeoOpportunity,
  OpportunityAnalysis,
  OpportunityPriority,
  OpportunityType,
} from "./types";

function getPriority(score: number): OpportunityPriority {
  if (score >= 75) return "high";
  if (score >= 45) return "medium";
  return "low";
}

function calculateScore(row: SearchMetric): number {
  let score = 0;

  // Impression volume
  if (row.impressions >= 5000) score += 40;
  else if (row.impressions >= 1000) score += 30;
  else if (row.impressions >= 500) score += 20;
  else if (row.impressions >= 100) score += 10;

  // Ranking potential
  if (row.position >= 4 && row.position <= 10) {
    score += 35;
  } else if (row.position > 10 && row.position <= 20) {
    score += 25;
  }

  // Low CTR
  if (row.ctr < 0.01) score += 25;
  else if (row.ctr < 0.02) score += 15;
  else if (row.ctr < 0.03) score += 10;

  return Math.min(score, 100);
}

function createOpportunity(
  row: SearchMetric,
  targetType: "keyword" | "page",
  type: OpportunityType,
  reason: string,
  recommendation: string
): SeoOpportunity {
  const score = calculateScore(row);

  return {
    id: `${targetType}:${type}:${row.keys[0]}`,
    type,
    target: row.keys[0],
    targetType,
    clicks: row.clicks,
    impressions: row.impressions,
    ctr: row.ctr,
    position: row.position,
    score,
    priority: getPriority(score),
    reason,
    recommendation,
  };
}

export function analyzeOpportunities(
  queries: SearchMetric[],
  pages: SearchMetric[]
): OpportunityAnalysis {
  const opportunities: SeoOpportunity[] = [];

  for (const row of queries) {
    if (!row.keys?.[0] || row.impressions < 100) continue;

    if (row.ctr < 0.02 && row.position <= 20) {
      opportunities.push(
        createOpportunity(
          row,
          "keyword",
          "low_ctr",
          "High visibility with a low click-through rate.",
          "Review the ranking page's title and meta description. Make the search snippet more relevant and compelling."
        )
      );
    }

    if (row.position >= 4 && row.position <= 10) {
      opportunities.push(
        createOpportunity(
          row,
          "keyword",
          "quick_win",
          "This keyword is already ranking on the first page on average.",
          "Improve content relevance, strengthen internal links, and review competing search results."
        )
      );
    } else if (row.position > 10 && row.position <= 20) {
      opportunities.push(
        createOpportunity(
          row,
          "keyword",
          "content_expansion",
          "This keyword is ranking near the first page on average.",
          "Expand the relevant content, address search intent, and strengthen internal linking."
        )
      );
    }
  }

  for (const row of pages) {
    if (!row.keys?.[0] || row.impressions < 500) continue;

    if (row.ctr < 0.02 && row.position <= 20) {
      opportunities.push(
        createOpportunity(
          row,
          "page",
          "underperforming_page",
          "This page receives substantial impressions but relatively few clicks.",
          "Review the page title, meta description, search intent, and competing search snippets."
        )
      );
    }
  }

  opportunities.sort((a, b) => b.score - a.score);

  return {
    opportunities,
    summary: {
      total: opportunities.length,
      high: opportunities.filter(
        (item) => item.priority === "high"
      ).length,
      medium: opportunities.filter(
        (item) => item.priority === "medium"
      ).length,
      low: opportunities.filter(
        (item) => item.priority === "low"
      ).length,
    },
  };
}