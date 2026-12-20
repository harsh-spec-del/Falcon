/**
 * TypeScript mirror of Team B's Agent Intelligence Layer Pydantic contracts
 * (agent_intelligence/contracts/*). These types describe wire payloads only;
 * all validation is authoritative on Team B's FastAPI adapter.
 */

export type LowMedHigh = 'LOW' | 'MEDIUM' | 'HIGH';

export type SignalSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'UNKNOWN';

export type SignalClassification = 'INCIDENT' | 'LIKELY_FALSE_POSITIVE' | 'INDETERMINATE';

export type InvestigationStatus = 'COMPLETED' | 'EARLY_EXIT' | 'PARTIAL' | 'FAILED' | 'CANCELLED';

export type SourceType =
  | 'application_logs'
  | 'metrics'
  | 'distributed_traces'
  | 'deployment_history'
  | 'git_metadata'
  | 'incident_tickets'
  | 'service_metadata'
  | 'dependency_graph'
  | 'related_alerts';

export type EvidenceFreshness = 'FRESH' | 'AGING' | 'STALE' | 'UNKNOWN';

export type EvidenceCompleteness = 'COMPLETE' | 'PARTIAL' | 'TRUNCATED' | 'EMPTY' | 'UNKNOWN';

export type EvidenceGapReason =
  | 'SOURCE_UNAVAILABLE'
  | 'TIMEOUT'
  | 'PERMISSION_DENIED'
  | 'EMPTY_RESULT'
  | 'INVALID_RESPONSE'
  | 'BUDGET_EXHAUSTED'
  | 'CANCELLED'
  | 'GATEWAY_ERROR';

export type DiagnosisStatus =
  | 'ROOT_CAUSE_IDENTIFIED'
  | 'INCONCLUSIVE'
  | 'NO_INCIDENT_EARLY_EXIT'
  | 'PARTIAL_FAILURE'
  | 'FAILED'
  | 'CANCELLED';

export type CausalLinkType = 'CAUSAL' | 'CONTRIBUTING' | 'SYMPTOM' | 'CORRELATED_ONLY';

export type AdvisoryActionType =
  | 'INVESTIGATE_FURTHER'
  | 'ROLLBACK_REVIEW'
  | 'CONFIG_AUDIT'
  | 'DEPENDENCY_CHECK'
  | 'CAPACITY_REVIEW'
  | 'TRAFFIC_MITIGATION_REVIEW'
  | 'HOTFIX_REVIEW'
  | 'DATA_INTEGRITY_CHECK'
  | 'ALERT_TUNING_REVIEW'
  | 'MONITOR_AND_ESCALATE'
  | 'OTHER_ADVISORY';

export type StageName =
  | 'stage_1_triage'
  | 'stage_2_planning'
  | 'stage_3_collection'
  | 'stage_4_validation'
  | 'stage_5_hypothesis_generation'
  | 'stage_6_hypothesis_evaluation'
  | 'stage_7_root_cause_analysis'
  | 'stage_8_recommendations'
  | 'stage_9_final_package';

// ---------------------------------------------------------------------------
// Input contracts (sent to POST /api/v1/investigations)
// ---------------------------------------------------------------------------

export interface NormalizedSignal {
  signal_id: string;
  signal_type: string;
  affected_service: string;
  severity: SignalSeverity;
  timestamp: string;
  summary: string;
  source_system: string;
  environment: string;
  attributes: Record<string, unknown>;
  duplicate_of_signal_id: string | null;
  related_signal_ids: string[];
}

export interface SourceAvailability {
  source_type: SourceType;
  source_name: string;
  available: boolean;
  notes: string | null;
}

export interface InvestigationRequest {
  investigation_id: string;
  signal: NormalizedSignal;
  available_sources: SourceAvailability[];
  requested_at: string;
  correlation_id: string | null;
  lookback_minutes: number | null;
  lookahead_minutes: number | null;
  metadata: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Evidence contracts
// ---------------------------------------------------------------------------

export interface TimeWindow {
  start: string;
  end: string;
}

export interface PlannedOperation {
  operation_id: string;
  source_type: SourceType;
  source_name: string;
  service: string;
  time_window: TimeWindow;
  filters: Record<string, unknown>;
  rationale: string;
  priority: number;
  is_critical: boolean;
}

export interface InvestigationPlan {
  investigation_id: string;
  time_window: TimeWindow;
  operations: PlannedOperation[];
  skipped_sources: string[];
  rejected_llm_operations: string[];
  planning_mode: 'deterministic' | 'llm_refined';
  notes: string[];
}

export interface EvidenceItem {
  evidence_id: string;
  investigation_id: string;
  operation_id: string;
  source_name: string;
  source_type: SourceType;
  service: string | null;
  timestamp_start: string | null;
  timestamp_end: string | null;
  retrieved_at: string;
  query_metadata: Record<string, unknown>;
  redacted_content: string;
  structured_observation: Record<string, unknown>;
  content_hash: string;
  freshness: EvidenceFreshness;
  completeness: EvidenceCompleteness;
  collection_errors: string[];
  redaction_applied: boolean;
  redaction_counts: Record<string, number>;
  injection_risk_detected: boolean;
  injection_flags: string[];
  is_duplicate: boolean;
  duplicate_of_evidence_id: string | null;
  validation_issues: string[];
  is_valid: boolean;
}

export interface EvidenceGap {
  gap_id: string;
  operation_id: string | null;
  source_type: SourceType | null;
  source_name: string;
  reason: EvidenceGapReason;
  detail: string;
  is_critical: boolean;
  recorded_at: string;
}

export interface ToolCallRecord {
  operation_id: string;
  source_type: SourceType;
  source_name: string;
  started_at: string;
  latency_ms: number;
  attempts: number;
  succeeded: boolean;
  items_returned: number;
  error_type: string | null;
  error_message: string | null;
}

export interface EvidenceValidationReport {
  total_received: number;
  valid_unique_count: number;
  duplicate_count: number;
  invalid_count: number;
  stale_count: number;
  injection_flagged_count: number;
  redacted_item_count: number;
  distinct_valid_source_types: SourceType[];
  issues: string[];
}

// ---------------------------------------------------------------------------
// Reasoning contracts
// ---------------------------------------------------------------------------

export interface TriageResult {
  signal_type: string;
  affected_service: string;
  severity: SignalSeverity;
  timestamp: string;
  relevant_attributes: Record<string, unknown>;
  sufficient_information: boolean;
  classification: SignalClassification;
  classification_confidence: LowMedHigh;
  classification_rationale: string;
  early_exit: boolean;
  early_exit_reason: string | null;
  is_duplicate_signal: boolean;
  missing_signal_fields: string[];
  triage_mode: 'deterministic' | 'llm_assisted';
}

export interface CitationCheck {
  evidence_id: string;
  stance: 'supporting' | 'contradicting';
  exists_in_store: boolean;
  is_valid_evidence: boolean;
  alignment_passed: boolean;
  polarity_conflict: boolean;
  overlap_score: number;
  note: string;
}

export interface Hypothesis {
  hypothesis_id: string;
  description: string;
  proposed_technical_mechanism: string;
  affected_component: string;
  supporting_evidence_ids: string[];
  contradicting_evidence_ids: string[];
  expected_observations: string[];
  missing_evidence: string[];
  alternative_explanations: string[];
  mechanism_plausibility: LowMedHigh;
  temporal_correlation_only_risk: boolean;
}

export interface HypothesisEvaluation {
  hypothesis_id: string;
  evidence_strength: LowMedHigh;
  rank: number;
  internal_score: number;
  valid_supporting_ids: string[];
  valid_contradicting_ids: string[];
  invalid_cited_ids: string[];
  unsupported_citation_ids: string[];
  citation_checks: CitationCheck[];
  independent_source_types: SourceType[];
  stale_evidence_ids: string[];
  contradiction_count: number;
  missing_critical_observation_count: number;
  positive_factors: string[];
  limiting_factors: string[];
  strength_explanation: string;
  eligible_for_selection: boolean;
}

export interface CausalStep {
  step_order: number;
  component: string;
  event_description: string;
  link_type: CausalLinkType;
  evidence_ids: string[];
  timestamp_hint: string | null;
}

export interface RootCauseAnalysis {
  diagnosis_status: DiagnosisStatus;
  selected_hypothesis_id: string | null;
  diagnosis_evidence_strength: LowMedHigh;
  root_cause_explanation: string;
  evidence_strength_explanation: string;
  causal_chain: CausalStep[];
  supporting_evidence_ids: string[];
  contradicting_evidence_ids: string[];
  alternative_hypothesis_ids: string[];
  missing_information: string[];
  investigation_limitations: string[];
  unsupported_claim_notes: string[];
  synthesis_mode: 'deterministic' | 'llm_validated';
}

export interface RemediationRecommendation {
  recommendation_id: string;
  action_type: AdvisoryActionType;
  target_component: string;
  reason: string;
  expected_impact: string;
  risk_level: LowMedHigh;
  blast_radius: string;
  preconditions: string[];
  validation_plan: string[];
  rollback_considerations: string[];
  required_human_approval: boolean;
  grounding_evidence_ids: string[];
  safety_notes: string[];
}

// ---------------------------------------------------------------------------
// Output contracts
// ---------------------------------------------------------------------------

export interface TimelineEntry {
  timestamp: string;
  category: 'signal' | 'evidence' | 'workflow' | 'gap';
  summary: string;
  reference_id: string | null;
}

export interface StageTrace {
  stage: StageName;
  started_at: string;
  ended_at: string;
  latency_ms: number;
  status: 'ok' | 'skipped' | 'partial' | 'failed' | 'cancelled';
  summary: string;
  errors: string[];
}

export interface LLMCallRecord {
  call_id: string;
  stage: StageName;
  provider: string;
  model: string;
  prompt_version: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  latency_ms: number;
  succeeded: boolean;
  used_fallback: boolean;
  fallback_reason: string | null;
  error_message: string | null;
}

export interface ModelUsageSummary {
  total_calls: number;
  successful_calls: number;
  failed_calls: number;
  total_prompt_tokens: number;
  total_completion_tokens: number;
  total_tokens: number;
  total_llm_latency_ms: number;
  fallback_used: boolean;
  calls: LLMCallRecord[];
}

export interface SafetyAttestation {
  read_only_tools_only: boolean;
  autonomous_remediation_executed: boolean;
  auto_approved_recommendations: boolean;
  human_review_required: boolean;
  external_content_treated_as_untrusted: boolean;
  injection_attempts_flagged: number;
  redacted_evidence_items: number;
  blocked_recommendation_commands: number;
}

export interface InvestigationResult {
  schema_version: string;
  workflow_version: string;
  prompt_version: string;
  investigation_id: string;
  signal_id: string;
  correlation_id: string | null;
  status: InvestigationStatus;
  started_at: string;
  completed_at: string;
  total_latency_ms: number;
  incident_classification: SignalClassification;
  incident_classification_confidence: LowMedHigh;
  diagnosis_evidence_strength: LowMedHigh;
  incident_summary: string;
  affected_services: string[];
  triage: TriageResult;
  plan: InvestigationPlan | null;
  investigation_timeline: TimelineEntry[];
  evidence_collected: EvidenceItem[];
  evidence_gaps: EvidenceGap[];
  evidence_validation: EvidenceValidationReport | null;
  hypotheses: Hypothesis[];
  hypothesis_evaluations: HypothesisEvaluation[];
  root_cause_analysis: RootCauseAnalysis;
  recommendations: RemediationRecommendation[];
  risks_and_limitations: string[];
  stage_traces: StageTrace[];
  tool_calls: ToolCallRecord[];
  model_usage: ModelUsageSummary;
  safety: SafetyAttestation;
  partial_errors: string[];
  metadata: Record<string, unknown>;
}

export interface InvestigationPackage {
  result: InvestigationResult;
  report_markdown: string;
}

// ---------------------------------------------------------------------------
// Temporary FastAPI adapter metadata (falcon_api)
// ---------------------------------------------------------------------------

export interface HealthResponse {
  status: string;
  service: string;
  adapter_version: string;
  schema_version: string;
  workflow_version: string;
  prompt_version: string;
  mode: string;
  fixture_mode: boolean;
  live_evidence_connected: boolean;
  llm_provider: string;
  llm_model: string;
  investigation_timeout_seconds: number;
  scenario_count: number;
}

export interface ScenarioSummary {
  id: string;
  title: string;
  description: string;
  signal_type: string;
  affected_service: string;
  severity: SignalSeverity;
  environment: string;
  signal_timestamp: string;
  signal_summary: string;
  available_sources: SourceAvailability[];
  fixture_services: string[];
  fixture_sources: SourceType[];
  fixture_record_count: number;
  fixture_window_start: string | null;
  fixture_window_end: string | null;
  llm_mode: string;
}

export interface ScenarioListResponse {
  mode: string;
  scenarios: ScenarioSummary[];
}
