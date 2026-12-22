export type NavModule =
  | 'overview'
  | 'live-monitoring'
  | 'incidents-logs'
  | 'ai-investigation'
  | 'reports';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';

export type HealthStatus = 'Healthy' | 'Degraded' | 'Unavailable';

export type IncidentStatus = 'Open' | 'Investigating' | 'Resolved';

export type ServiceType = 'Application' | 'Database' | 'Pipeline' | 'Infrastructure';

export type EnvironmentFilter = 'all' | 'production' | 'staging' | 'demo';

export type TimeRange = '15m' | '1h' | '6h' | '24h';

export type LogLevel = 'ERROR' | 'WARN' | 'INFO' | 'DEBUG';

export type ReportOutcome =
  | 'Root Cause Identified'
  | 'Inconclusive'
  | 'Insufficient Evidence';

export type UiPreviewState = 'normal' | 'loading' | 'error';

export interface MetricPoint {
  time: string; // HH:mm UTC
  cpu: number;
  memory: number;
  networkMbps: number;
  disk: number;
}

export interface NodeMetric {
  nodeId: string;
  cluster: string;
  zone: string;
  environment: Exclude<EnvironmentFilter, 'all'>;
  status: HealthStatus;
  cpu: number;
  memory: number;
  networkMbps: number;
  disk: number;
  podsRunning: number;
  podsTotal: number;
}

export interface ApplicationMetrics {
  latencyP95Ms: number;
  requestRateRps: number;
  errorRatePct: number;
}

export interface DatabaseMetrics {
  activeConnections: number;
  poolUtilizationPct: number;
  queryLatencyMs: number;
}

export interface PipelineMetrics {
  processingLagSec: number;
  queueBacklog: number;
  failedMessages: number;
}

export interface InfrastructureMetrics {
  cpuPct: number;
  memoryPct: number;
  availabilityPct: number;
}

export interface ServiceTimeSeriesPoint {
  time: string;
  primary: number;
  secondary: number;
  tertiary: number;
}

export interface MonitoredService {
  id: string;
  name: string;
  type: ServiceType;
  environment: Exclude<EnvironmentFilter, 'all'>;
  cluster: string;
  owner: string;
  region: string;
  status: HealthStatus;
  lastUpdated: string; // ISO-8601 UTC
  version: string;
  applicationMetrics?: ApplicationMetrics;
  databaseMetrics?: DatabaseMetrics;
  pipelineMetrics?: PipelineMetrics;
  infrastructureMetrics?: InfrastructureMetrics;
  series: ServiceTimeSeriesPoint[];
}

export interface LiveAlert {
  id: string;
  severity: Severity;
  affectedService: string;
  serviceId: string;
  environment: Exclude<EnvironmentFilter, 'all'>;
  detectedAt: string; // ISO-8601 UTC
  kind: 'Alert' | 'Anomaly';
  description: string;
  relatedIncidentId: string | null;
}

export interface TimelineEvent {
  id: string;
  timestamp: string; // ISO-8601 UTC
  stage:
    | 'Anomaly Detected'
    | 'Alert Generated'
    | 'Incident Created'
    | 'Logs & Evidence Collected'
    | 'AI Investigation Started'
    | 'AI Investigation Updated'
    | 'Diagnosis Produced'
    | 'Incident Resolved';
  summary: string;
  source: string;
  evidenceIds?: string[];
}

export interface AiInvestigationSummary {
  status: 'Completed' | 'In Progress' | 'Needs More Evidence' | 'Pending Triage';
  leadingHypothesis: string;
  isConfirmedRootCause: boolean;
  confidenceLabel: 'High' | 'Medium' | 'Low' | 'Insufficient';
  keySupportingEvidence: {
    evidenceId: string;
    source: string;
    summary: string;
  }[];
  caveat: string;
}

export interface IncidentRecord {
  id: string;
  title: string;
  severity: Severity;
  status: IncidentStatus;
  affectedService: string;
  affectedServiceId: string;
  impactedComponents: string[];
  environment: Exclude<EnvironmentFilter, 'all'>;
  detectedAt: string; // ISO-8601 UTC
  resolvedAt?: string;
  description: string;
  userImpact: string;
  degradationSummary: string;
  availabilityPctDuringIncident: string;
  timeline: TimelineEvent[];
  aiSummary: AiInvestigationSummary;
  linkedReportId?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string; // ISO-8601 UTC
  level: LogLevel;
  service: string;
  serviceId: string;
  environment: Exclude<EnvironmentFilter, 'all'>;
  incidentId: string | null;
  message: string;
  source: string;
  evidenceId?: string;
  redactionsApplied?: string[];
  raw: Record<string, unknown>;
}

export interface EvidenceRef {
  evidenceId: string;
  sourceType: 'log' | 'metric' | 'pipeline' | 'config' | 'ticket';
  sourceName: string;
  timestamp: string; // ISO-8601 UTC
  observation: string;
  reliability: 'High' | 'Medium' | 'Low';
  redacted?: boolean;
}

export interface InvestigationReport {
  id: string;
  title: string;
  incidentId: string;
  incidentTitle: string;
  affectedService: string;
  environment: Exclude<EnvironmentFilter, 'all'>;
  generatedAt: string; // ISO-8601 UTC
  outcome: ReportOutcome;
  confidenceLabel: 'High' | 'Medium' | 'Low' | 'Insufficient';
  incidentSummary: string;
  impactSummary: string;
  investigationOverview: string;
  investigationSteps: {
    stepNumber: number;
    title: string;
    status: 'Completed' | 'Partial' | 'Skipped';
    detail: string;
  }[];
  confirmedFacts: string[];
  suspectedCauses: string[];
  rootCauseAssessment: string;
  isRootCauseConfirmed: boolean;
  affectedComponents: {
    name: string;
    type: ServiceType;
    relationship: 'Primary' | 'Downstream' | 'Upstream';
    impact: string;
  }[];
  supportingEvidence: EvidenceRef[];
  alternativeHypotheses: {
    hypothesis: string;
    status: 'Ruled Out' | 'Unverified' | 'Partially Supported';
    rationale: string;
  }[];
  unresolvedQuestions: string[];
  modelUsageNote: string;
}

export interface ActivityEvent {
  id: string;
  type: 'incident_created' | 'investigation_completed' | 'incident_resolved';
  title: string;
  subtitle: string;
  timestamp: string; // ISO-8601 UTC
  incidentId: string;
  severity?: Severity;
}

/* ==========================================================================
   Blast Radius Analysis Types (AI Investigation & Service Map → Impact & Predictive Intelligence)
   ========================================================================== */

export type AiSubView = 'impact-intelligence' | 'investigation-workspace';

export type BlastNodeStatus =
  | 'Unavailable'
  | 'Degraded'
  | 'Healthy'
  | 'Infrastructure'
  | 'Uncertain';

export type ImpactClassification =
  | 'Root Origin'
  | 'Directly Affected'
  | 'Indirectly Affected'
  | 'Potential Impact'
  | 'Healthy Dependency';

export type BlastEdgeKind =
  | 'confirmed_dependency'
  | 'observed_impact'
  | 'suspected_propagation';

export type ImpactCertainty = 'Confirmed' | 'Suspected' | 'No Observed Impact';

export interface BlastEvidenceItem {
  evidenceId: string;
  source: string;
  timestamp: string; // ISO-8601 UTC
  observation: string;
  certainty: 'Confirmed' | 'Suspected';
}

export interface BlastRadiusNode {
  id: string;
  name: string;
  type: ServiceType;
  status: BlastNodeStatus;
  impact: ImpactClassification;
  certainty: ImpactCertainty;
  ring: 0 | 1 | 2 | 3; // 0: Root Origin, 1: Direct, 2: Indirect, 3: Healthy / Context
  lastUpdated: string; // ISO-8601 UTC
  metricsSummary: string;
  evidence: BlastEvidenceItem[];
  explanation: {
    whyAffected: string;
    dependencyPath: string[];
    evidenceSummary: string;
    caveat: string;
  };
}

export interface BlastRadiusEdge {
  id: string;
  source: string; // node id (upstream / initiator)
  target: string; // node id (downstream / affected)
  kind: BlastEdgeKind;
  label: string;
}

export interface BlastRadiusIncident {
  incidentId: string;
  title: string;
  severity: Severity;
  rootServiceId: string;
  rootServiceName: string;
  lastUpdated: string; // ISO-8601 UTC
  summary: string;
  nodes: BlastRadiusNode[];
  edges: BlastRadiusEdge[];
}
