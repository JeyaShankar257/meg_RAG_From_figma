export type UserRole = "doctor" | "patient" | "care_team" | "admin";

export interface Doctor {
  id: string;
  name: string;
  email: string;
  specialty: string;
  avatar?: string;
}

export interface ConditionRecord {
  id: string;
  name: string;
  status: "active" | "resolved";
  diagnosedAt?: string;
  resolvedAt?: string;
}

export interface Patient {
  id: string;
  patientId: string; // PT-00231 format
  name: string;
  email: string;
  dob: string;
  age: number;
  gender: string;
  phone: string;
  address: string;
  status: "active" | "invited" | "pending" | "discharged";
  assignedDoctor: string;
  careTeam: string[];
  conditions: string[];
  conditionRecords?: ConditionRecord[];
  dischargedAt?: string;
  dischargeNotes?: string;
  adherenceScore: number;
  trend: "up" | "down" | "stable";
  hasEscalation: boolean;
  lastVisit: string;
  avatar?: string;
}

export interface Visit {
  id: string;
  patientId: string;
  date: string;
  condition: string;
  symptoms: string[];
  notes: string;
  proposedSolution: string;
  outcome: string;
  relatedVisits?: string[];
  doctor: string;
  prescriptionId?: string;
}

export interface Medication {
  id: string;
  name: string;
  genericName: string;
  strength: string;
  unit: string;
  frequency: string;
  quantity: number;
  duration: string;
  instructions: string;
  startDate: string;
  endDate: string;
  status: "active" | "completed" | "paused";
  prescribedBy: string;
  contraindications?: string[];
  nextDose?: string;
}

export interface DoseLog {
  date: string;
  status: "taken" | "late" | "skipped" | "missed";
  timestamp?: string;
  method?: string;
  reason?: string;
}

export interface AdherenceData {
  score: number;
  trend: number; // percentage change
  taken: number;
  late: number;
  skipped: number;
  missed: number;
  deliveryFailures: number;
  logs: DoseLog[];
  heatmapData: HeatmapCell[];
}

export interface HeatmapCell {
  date: string;
  status: "taken" | "late" | "skipped" | "missed" | "none";
  value: number;
}

export type RagSourceType =
  | "guideline"
  | "research"
  | "patient_visit"
  | "patient_report"
  | "medication_reference";

export interface RetrievedEvidence {
  sourceId: string;
  chunkId?: string;
  title: string;
  sourceType: RagSourceType;
  sourceTier?: "patient_record" | "external_mcp";
  publisher?: string;
  date?: string;
  url?: string;
  excerpt: string;
  relevanceNote?: string;
  similarityScore?: number;
}

export type RagEvidenceStatus = "sufficient" | "limited" | "insufficient" | "conflicting";

export interface RagAnalysisRequest {
  patientId: string;
  symptoms: string;
  question?: string;
}

export interface RagAnalysisResponse {
  id: string;
  status: "pending" | "running" | "complete" | "error";
  evidence: RetrievedEvidence[];
  analysis?: AIAnalysis;
  error?: string;
  evidenceStatus?: RagEvidenceStatus;
  correlationId?: string;
  retryable?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AIPrescriptionSuggestion {
  name: string;
  genericName: string;
  strength: string;
  unit: string;
  frequency: string;
  quantity: number;
  days: number;
  startDate?: string;
  endDate?: string;
  instructions: string;
  reasoning: string;
  citations: Citation[];
  safetyCheck?: {
    status: "verified" | "warning" | "unavailable";
    source: string;
    details: string;
    interactions?: string[];
  };
}

export interface AIAnalysis {
  id: string;
  type: "diagnostic" | "pattern";
  status: "pending" | "running" | "complete" | "error";
  confidence: number;
  severity?: "none" | "mild" | "concerning" | "urgent";
  rootCause?: string;
  hypothesis: string;
  explanation: string;
  safetyFlags: string[];
  citations: Citation[];
  relatedVisits: string[];
  modelVersion: string;
  createdAt: string;
  reviewed?: boolean;
  suggestedMedications?: AIPrescriptionSuggestion[];
  retrievedEvidence?: RetrievedEvidence[];
  ragQueryId?: string;
  promptVersion?: string;
  evidenceStatus?: RagEvidenceStatus;
}

export interface Citation {
  id: string;
  title?: string;
  publisher?: string;
  date?: string;
  relevanceNote?: string;
  type?: "guideline" | "research_study" | "other" | "patient_record";
  url?: string;
  evidenceId?: string;
  sourceLabel?: string;
  sourceTier?: "patient_record" | "external_mcp";
  excerpt?: string;
  publicationDate?: string;
  relevanceScore?: number;
}

export interface Prescription {
  id: string;
  medication: Medication;
  status: "draft" | "pending_review" | "approved" | "active" | "superseded";
  suggestedBy: "ai" | "doctor";
  approvedBy?: string;
  approvedAt?: string;
  citations: Citation[];
  revisions: PrescriptionRevision[];
}

export interface PrescriptionRevision {
  id: string;
  changedBy: string;
  changedAt: string;
  changes: Record<string, { from: string | number; to: string | number }>;
  reason: string;
}

export interface Escalation {
  id: string;
  patientId: string;
  patientName: string;
  severity: "mild" | "concerning" | "urgent";
  rootCause: string;
  confidence: number;
  explanation: string;
  createdAt: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  status: "open" | "acknowledged" | "resolved";
  aiModelVersion: string;
}

export interface CareTeamMember {
  id: string;
  name: string;
  role: string;
  email: string;
  avatar?: string;
}

export interface PipelineStage {
  id: string;
  name: string;
  status: "idle" | "running" | "complete" | "error";
  lastRun?: string;
  agentName: string;
  description: string;
  logs: AgentLog[];
}

export interface AgentLog {
  id: string;
  timestamp: string;
  level: "info" | "warn" | "error";
  message: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface Report {
  id: string;
  period: "weekly" | "monthly";
  startDate: string;
  endDate: string;
  adherencePercent: number;
  missedDays: number;
  trend: "improving" | "stable" | "declining";
  insights: string[];
  deliveredAt?: string;
}

export interface PatientUploadedReport {
  id: string;
  patientId: string;
  patientName: string;
  title: string;
  category: "blood_test" | "imaging" | "prescription" | "discharge_summary" | "other";
  reportDate: string;
  note?: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  fileDataUrl: string;
  uploadedAt: string;
  status: "shared" | "reviewed";
  reviewedAt?: string;
  indexingStatus?: "not_indexed" | "uploaded" | "indexing" | "ready" | "failed";
  indexingError?: string;
  indexedAt?: string;
}

export interface TrustScoreComponent {
  name: string;
  score: number;
  weight: number;
  description: string;
}

export interface SparklinePoint {
  date: string;
  value: number;
}

// ─── Pipeline Types (Doctor Portal Backend) ──────────────────────────────────

export type PipelineRunStatus = "pending" | "running" | "completed" | "failed";

export type PipelineStageKey =
  | "reminder_agent"
  | "pattern_detection_agent"
  | "patient_warning_agent"
  | "sos_agent"
  | "dose_logging_agent"
  | "escalation_agent"
  | "care_team_interaction_agent";

export type PipelineStageStatus =
  | "idle"
  | "running"
  | "complete"
  | "error"
  | "retrying";

export type PipelineLogLevel = "info" | "warn" | "error";

export interface PipelineRun {
  id: string;
  patientId: string;
  workspaceId: string;
  triggerType: string;
  triggerId?: string;
  status: PipelineRunStatus;
  correlationId: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  lastError?: string;
}

export interface PipelineStageDurable {
  id: string;
  pipelineRunId: string;
  stageKey: PipelineStageKey;
  status: PipelineStageStatus;
  agentName: string;
  attempt: number;
  lastJobId?: string;
  startedAt?: string;
  completedAt?: string;
  lastError?: string;
  updatedAt: string;
}

export interface PipelineStageLogEntry {
  id: string;
  pipelineStageId: string;
  jobId?: string;
  level: PipelineLogLevel;
  message: string;
  metadata?: Record<string, string | number | boolean>;
  correlationId?: string;
  createdAt: string;
}

export const PIPELINE_STAGE_DISPLAY: Record<PipelineStageKey, string> = {
  reminder_agent: "Dose Reminder Agent",
  pattern_detection_agent: "Pattern Detection Agent",
  patient_warning_agent: "Patient Health Warning Agent",
  sos_agent: "Doctor & Guardian SOS Agent",
  dose_logging_agent: "Dose Logging Agent",
  escalation_agent: "Escalation Agent",
  care_team_interaction_agent: "Care Team Interaction",
};

export const CANONICAL_4_STAGES: PipelineStageKey[] = [
  "reminder_agent",
  "pattern_detection_agent",
  "patient_warning_agent",
  "sos_agent",
];

// ─── Doctor Dashboard Aggregates ──────────────────────────────────────────────

export type MetricAvailability = "available" | "unavailable" | "error";

export interface DashboardMetric<T> {
  value: T;
  availability: MetricAvailability;
  errorMessage?: string;
}

export interface DashboardActivity {
  id: string;
  type: string;
  description: string;
  patientId?: string;
  patientName?: string;
  timestamp: string;
  correlationId?: string;
}

export interface DoctorDashboardResponse {
  patientCount: DashboardMetric<number>;
  averageAdherence: DashboardMetric<number>;
  openEscalations: DashboardMetric<number>;
  remindersDelivered: DashboardMetric<number>;
  recentActivity: DashboardActivity[];
  freshnessTimestamp: string;
  correlationId: string;
}

// ─── Pipeline Status & Logs Response ──────────────────────────────────────────

export interface PipelineStageWithLogs extends PipelineStageDurable {
  logs: PipelineStageLogEntry[];
}

export interface PatientPipelineResponse {
  run: PipelineRun | null;
  stages: PipelineStageWithLogs[];
  correlationId: string;
}

// ─── Approval Payloads ────────────────────────────────────────────────────────

export interface ApprovalSuggestionData {
  analysisId?: string;
  name: string;
  genericName: string;
  strength: string;
  unit: string;
  frequency: string;
  quantity: number;
  days: number;
  instructions: string;
  reasoning: string;
  citations: Array<{ id: string; title: string; publisher: string }>;
}

export interface ApprovalRequest {
  idempotencyKey: string;
  suggestion: ApprovalSuggestionData;
  editedValues?: Record<string, unknown>;
}

export interface ApprovalResponse {
  success: boolean;
  prescription: Prescription;
  visit?: Visit;
  revision?: PrescriptionRevision;
  pipelineRunId?: string;
  correlationId: string;
  isDuplicate?: boolean;
}

// ─── Doctor Preferences ───────────────────────────────────────────────────────

export interface DoctorNotificationPreferences {
  channels: Array<"email" | "sms" | "push">;
  quietHoursStart?: string;
  quietHoursEnd?: string;
}

export interface DoctorProfilePreferences {
  displayName?: string;
  specialty?: string;
  phone?: string;
  notification: DoctorNotificationPreferences;
}

export interface DoctorSettingsResponse {
  profile: {
    id: string;
    fullName: string;
    email: string;
    role: UserRole;
  };
  preferences: DoctorProfilePreferences;
  correlationId: string;
}

// ─── Typed Recoverable API Errors ─────────────────────────────────────────────

export type RecoverableErrorCode =
  | "validation_error"
  | "authorization_error"
  | "not_found"
  | "conflict"
  | "service_unavailable"
  | "internal_error";

export interface RecoverableApiError {
  error: RecoverableErrorCode;
  message: string;
  correlationId: string;
  retryable: boolean;
  details?: Array<{ path: string; message: string }>;
}

// ─── Patient Portal Types ───────────────────────────────────────────────────

export type PatientDoseStatus = "scheduled" | "taken" | "missed" | "late" | "skipped";

export interface PatientDailyDoseSchedule {
  id: string; // UUID schedule ID
  patientId: string;
  prescriptionId: string;
  medicationName: string;
  dosage: string;
  scheduledTime: string;
  scheduledAt: string;
  windowMinutes: number;
  status: PatientDoseStatus;
  loggedAt?: string | null;
  reason?: string | null;
}

export interface PatientAdherenceSummary {
  patientId: string;
  score: number;
  takenPercentage: number;
  latePercentage?: number;
  missedPercentage: number;
  skippedPercentage?: number;
  takenCount: number;
  lateCount?: number;
  missedCount: number;
  skippedCount?: number;
  totalAssignedCount?: number;
  currentStreakDays: number;
  trend: "up" | "down" | "stable";
  calculatedAt: string;
  logs: Array<{
    id?: string;
    scheduleId?: string;
    patientId?: string;
    status: "pending" | "taken" | "late" | "missed" | "skipped";
    method?: string;
    reason?: string;
    idempotencyKey?: string;
    loggedAt?: string;
    medicationName?: string;
    dosage?: string;
  }>;
  heatmapData?: HeatmapCell[];
  sparklineData?: SparklinePoint[];
}

export interface TransparencyTrustSignal {
  category: string;
  label: string;
  status: "verified" | "active" | "monitored";
  description: string;
  lastVerifiedAt: string;
}

export interface TransparencyAuditSummary {
  id: string;
  action: string;
  actorRole: string;
  description: string;
  occurredAt: string;
}

export interface PatientTransparencyResponse {
  patientId: string;
  consent: {
    id?: string;
    patientId?: string;
    shareWithCareTeam?: boolean;
    allowReminders?: boolean;
    allowAiAnalysis?: boolean;
    share_with_care_team?: boolean;
    allow_reminders?: boolean;
    allow_ai_analysis?: boolean;
    updatedByProfileId?: string;
    updatedAt?: string;
    updated_at?: string;
  } | null;
  trustSignals: TransparencyTrustSignal[];
  recentAudits: TransparencyAuditSummary[];
  assuranceScore: number;
  freshnessTimestamp: string;
  correlationId: string;
}
