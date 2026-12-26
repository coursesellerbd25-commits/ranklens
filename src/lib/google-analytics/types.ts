
/**
 * Google Analytics 4 (GA4) shared types.
 */

export interface GoogleAnalyticsConnection {
  id: string;
  user_id: string;
  google_email: string | null;
  access_token_encrypted: string;
  refresh_token_encrypted: string | null;
  token_expires_at: string | null;
  scopes: string | null;
  property_id: string | null;
  property_name: string | null;
  connected_at: string;
  updated_at: string;
}

export interface GoogleAnalyticsProperty {
  propertyId: string;
  displayName: string;
  account: string;
}

export interface SelectedGoogleAnalyticsProperty {
  propertyId: string;
  propertyName: string | null;
}

export interface GoogleAnalyticsPropertiesResponse {
  connected: boolean;
  selectedProperty?: SelectedGoogleAnalyticsProperty | null;
  properties?: GoogleAnalyticsProperty[];
  error?: string;
}

export interface GoogleAnalyticsReportRequest {
  propertyId?: string;
  startDate: string;
  endDate: string;
}

export interface GoogleAnalyticsDateRange {
  startDate: string;
  endDate: string;
}

export interface GoogleAnalyticsOverview {
  totalUsers: number;
  sessions: number;
  pageViews: number;
  engagementRate: number;
  bounceRate: number;
  averageSessionDuration: number;
  conversions: number;
}

export interface GoogleAnalyticsDailyTraffic {
  date: string;
  users: number;
  sessions: number;
  pageViews: number;
}

export interface GoogleAnalyticsTopPage {
  pagePath: string;
  pageViews: number;
  users: number;
}

export interface GoogleAnalyticsChannel {
  channel: string;
  sessions: number;
  users: number;
}

export interface GoogleAnalyticsReportResponse {
  success: boolean;
  propertyId: string;
  dateRange: GoogleAnalyticsDateRange;
  overview: GoogleAnalyticsOverview;
  dailyTraffic: GoogleAnalyticsDailyTraffic[];
  topPages: GoogleAnalyticsTopPage[];
  channels: GoogleAnalyticsChannel[];
  error?: string;
}

export interface GoogleAnalyticsApiError {
  error: string;
}
