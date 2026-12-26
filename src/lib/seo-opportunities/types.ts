export type SearchMetric = {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

export type OpportunityType =
  | "low_ctr"
  | "ranking"
  | "quick_win"
  | "content_expansion"
  | "underperforming_page";

export type OpportunityPriority = "high" | "medium" | "low";

export type SeoOpportunity = {
  id: string;
  type: OpportunityType;
  target: string;
  targetType: "keyword" | "page";
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  priority: OpportunityPriority;
  score: number;
  reason: string;
  recommendation: string;
};

export type OpportunityAnalysis = {
  opportunities: SeoOpportunity[];
  summary: {
    total: number;
    high: number;
    medium: number;
    low: number;
  };
};