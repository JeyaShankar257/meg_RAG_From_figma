import {
  DEMO_ADHERENCE,
  DEMO_CARE_TEAM,
  DEMO_DOCTOR,
  DEMO_PATIENTS,
  DEMO_PRESCRIPTIONS,
  DEMO_REPORTS,
  DEMO_VISITS,
} from "../mockData"
import type {
  Patient,
  Prescription,
  Report,
  Visit,
  DoctorDashboardResponse,
  PatientPipelineResponse,
  DoctorSettingsResponse,
  DoctorProfilePreferences,
  ApprovalResponse,
  PrescriptionRevision,
  PatientDailyDoseSchedule,
  PatientAdherenceSummary,
  PatientTransparencyResponse,
} from "../types"

const API_BASE = (import.meta.env?.VITE_API_BASE_URL ?? "/api").replace(
  /\/$/,
  "",
)

const ACCESS_TOKEN_KEY = "mednova_access_token"

const REFRESH_TOKEN_KEY = "mednova_refresh_token"

const DEV_USER_KEY = "mednova_dev_user"

type ApiPatient = {
  id: string
  full_name?: string
  contact_email?: string
  date_of_birth?: string
  contact_phone?: string
  gender?: string
  address?: string
  status?: "active" | "invited" | "pending" | "inactive" | "discharged"
  discharged_at?: string | null
  discharge_notes?: string | null
  hasEscalation?: boolean
  has_escalation?: boolean
  conditions?: Array<
    | string
    | {
        id?: string
        name?: string
        status?: "active" | "resolved"
        diagnosed_at?: string
        resolved_at?: string | null
      }
  >
  visits?: Array<{ visit_date?: string }>
}

export function normalizePatient(patient: ApiPatient): Patient {
  const name = patient.full_name?.trim() || "Unnamed patient"
  const patientId = patient.id.toUpperCase().startsWith("P-")
    ? `PT-${patient.id.slice(2)}`
    : patient.id

  const conditionRecords = Array.isArray(patient.conditions)
    ? patient.conditions
        .map((condition, idx) =>
          typeof condition === "string"
            ? {
                id: `cond-${idx}`,
                name: condition,
                status: "active" as const,
              }
            : {
                id: condition.id ?? `cond-${idx}`,
                name: condition.name ?? "",
                status: (condition.status ?? "active") as "active" | "resolved",
                diagnosedAt: condition.diagnosed_at,
                resolvedAt: condition.resolved_at ?? undefined,
              },
        )
        .filter((c) => Boolean(c.name))
    : []

  return {
    id: patient.id,
    patientId,
    name,
    email: patient.contact_email ?? "",
    dob: patient.date_of_birth ?? "",
    age: patient.date_of_birth
      ? Math.max(
          0,
          new Date().getFullYear() - new Date(patient.date_of_birth).getFullYear(),
        )
      : 0,
    gender: patient.gender ?? "",
    phone: patient.contact_phone ?? "",
    address: patient.address ?? "",
    status:
      patient.status === "inactive" ? "pending" : (patient.status ?? "pending"),
    assignedDoctor: "",
    careTeam: [],
    conditions: conditionRecords.map((c) => c.name),
    conditionRecords,
    dischargedAt: patient.discharged_at ?? undefined,
    dischargeNotes: patient.discharge_notes ?? undefined,
    adherenceScore: 0,
    trend: "stable",
    hasEscalation: Boolean(patient.hasEscalation ?? patient.has_escalation),
    lastVisit:
      patient.visits
        ?.map((visit) => visit.visit_date)
        .filter((date): date is string => Boolean(date))
        .sort()
        .at(-1) ?? "",
  }
}

function normalizeVisit(visit: Record<string, unknown>): Visit {
  const doctor =
    (visit.profiles as any)?.full_name ||
    visit.doctor ||
    DEMO_DOCTOR.name
  return {
    id: String(visit.id ?? crypto.randomUUID()),
    patientId: String(visit.patient_id ?? visit.patientId ?? ""),
    date: String(visit.visit_date ?? visit.date ?? new Date().toISOString().slice(0, 10)),
    condition: String(visit.condition ?? "Clinical Consultation"),
    symptoms: Array.isArray(visit.symptoms) ? visit.symptoms.map(String) : [],
    notes: String(visit.notes ?? ""),
    proposedSolution: String(
      visit.proposed_solution ?? visit.proposedSolution ?? "",
    ),
    outcome: String(visit.outcome ?? ""),
    relatedVisits: Array.isArray(visit.related_visits)
      ? visit.related_visits.map(String)
      : [],
    doctor: String(doctor),
    prescriptionId: visit.prescription_id ? String(visit.prescription_id) : undefined,
  }
}

function normalizePrescription(
  prescription: Record<string, unknown>,
): Prescription {
  const snapshot = (prescription.ai_suggestion_snapshot ?? {}) as Record<string, unknown>
  const rawMed = (prescription.medications ??
    prescription.medication ??
    snapshot ??
    {}) as Record<string, unknown>
  const medication = Array.isArray(rawMed) && rawMed.length > 0 ? (rawMed[0] as Record<string, unknown>) : rawMed
  const status = String(prescription.status ?? "pending_review")
  return {
    id: String(prescription.id ?? crypto.randomUUID()),
    status: (status === "approved"
      ? "active"
      : status) as Prescription["status"],
    suggestedBy: prescription.suggested_by === "ai" ? "ai" : "doctor",
    approvedBy: String(prescription.approved_by_profile_id ?? ""),
    approvedAt: String(prescription.approved_at ?? ""),
    citations: Array.isArray(prescription.citations) ? (prescription.citations as any) : [],
    revisions: Array.isArray(prescription.revisions) ? (prescription.revisions as any) : [],
    medication: {
      id: String(medication.id ?? snapshot.id ?? ""),
      name: String(medication.name ?? snapshot.name ?? "Medication"),
      genericName: String(medication.generic_name ?? snapshot.genericName ?? ""),
      strength: String(medication.dosage ?? medication.strength ?? snapshot.strength ?? ""),
      unit: String(medication.unit ?? snapshot.unit ?? ""),
      frequency: String(medication.frequency ?? medication.form ?? snapshot.frequency ?? ""),
      quantity: Number(medication.quantity ?? snapshot.quantity ?? 0),
      duration: String(medication.duration ?? (snapshot.days ? `${snapshot.days} days` : "")),
      instructions: String(medication.instructions ?? snapshot.instructions ?? ""),
      startDate: String(medication.start_date ?? medication.prescribed_at ?? new Date().toISOString().slice(0, 10)),
      endDate: String(medication.end_date ?? ""),
      status: "active",
      prescribedBy: String(medication.prescribed_by ?? ""),
      nextDose: String(medication.next_dose ?? ""),
    },
  }
}

export interface ApiUser {
  id: string
  patientId?: string

  role: "doctor" | "patient" | "care_team" | "admin"

  email: string

  fullName?: string

  mustChangePassword?: boolean

  approvalStatus?: "pending" | "approved" | "rejected"

  isVerified?: boolean

  patientStatus?: "pending" | "active" | "inactive"

  workspaceId?: string
}

export interface DoctorInvitation {
  id: string
  email: string
  fullName: string
  approvalStatus: "pending" | "approved" | "rejected"
  mustChangePassword: boolean
  workspaceId: string
  createdAt?: string
}

export interface OrphanRecord {
  id: string
  type: "auth_user" | "profile" | "patient"
  identifier: string
  details: string
  workspaceId?: string
}

export function getPatientId(user: ApiUser): string {
  return user.patientId ?? user.id
}

export type PortalRole = Extract<ApiUser["role"], "doctor" | "patient" | "admin">

export type ApiError = Error & {
  status?: number
  code?: string
  details?: unknown
}

export function isBackendConfigured(): boolean {
  return (
    import.meta.env?.VITE_USE_BACKEND === "true" ||
    Boolean(import.meta.env?.VITE_API_BASE_URL)
  )
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY)
}

export function saveSessionTokens(token: string, refreshToken: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, token)

  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
}

export function clearSessionTokens(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY)

  localStorage.removeItem(REFRESH_TOKEN_KEY)

  localStorage.removeItem(DEV_USER_KEY)
}

export function getDevelopmentUser(): ApiUser | null {
  if (isBackendConfigured() || !import.meta.env?.DEV) return null

  const value = localStorage.getItem(DEV_USER_KEY)

  if (!value) return null

  try {
    return JSON.parse(value) as ApiUser
  } catch {
    clearSessionTokens()

    return null
  }
}

export function saveDevelopmentUser(user: ApiUser): void {
  if (!isBackendConfigured() && import.meta.env.DEV) {
    localStorage.setItem(DEV_USER_KEY, JSON.stringify(user))
  }
}

let refreshInFlight: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return null

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ refreshToken }),
        })
        if (!res.ok) {
          clearSessionTokens()
          return null
        }
        const data = (await res.json()) as {
          token?: string
          refreshToken?: string
        }
        if (data?.token && data?.refreshToken) {
          saveSessionTokens(data.token, data.refreshToken)
          return data.token
        }
        return null
      } catch {
        return null
      } finally {
        refreshInFlight = null
      }
    })()
  }

  return refreshInFlight
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  allowRefresh = true,
): Promise<T> {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY)
  const correlationId = crypto.randomUUID()

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,

    credentials: "include",

    headers: {
      Accept: "application/json",

      ...(options.body ? { "Content-Type": "application/json" } : {}),

      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      "X-Correlation-ID": correlationId,

      ...options.headers,
    },
  })

  if (
    response.status === 401 &&
    allowRefresh &&
    !path.startsWith("/auth/login") &&
    !path.startsWith("/auth/refresh")
  ) {
    const newToken = await refreshAccessToken()
    if (newToken) {
      return request<T>(path, options, false)
    }
  }

  const body = (await response.json().catch(() => undefined)) as {
    message?: string
    error?: string
    details?: unknown
  } | undefined

  if (!response.ok) {
    const error = new Error(
      body?.message ??
        body?.error ??
        `Request failed with status ${response.status}`,
    ) as ApiError

    error.status = response.status

    error.code = body?.error

    error.details = body?.details

    throw error
  }

  return body as T
}

export const api = {
  auth: {
    acceptInvitation: async (accessToken: string, password: string) => {
      const response = await fetch(`${API_BASE}/auth/accept-invitation`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ accessToken, password }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        message?: string;
        email?: string;
      };
      if (!response.ok) {
        throw new Error(body.message ?? "Invitation could not be accepted.");
      }
      return body;
    },

    resendActivation: async (
      email: string,
      portal: "patient" | "doctor" = "patient",
    ) => {
      const response = await fetch(`${API_BASE}/auth/resend-activation`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, portal }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
      };
      if (!response.ok) {
        throw new Error(body.message ?? "Failed to request activation link.");
      }
      return body;
    },

    async login(email: string, password: string, portal: PortalRole) {
      if (!isBackendConfigured() && import.meta.env?.DEV) {
        if (!email || !password)
          throw new Error("Please enter your email and password.")

        if (
          (portal === "doctor" && email.includes("patient")) ||
          (portal === "patient" && email.includes("doctor"))
        ) {
          throw new Error("Invalid login credentials for this portal.")
        }

        const user: ApiUser =
          portal === "doctor"
            ? {
                id: DEMO_DOCTOR.id,
                role: "doctor",
                email,
                fullName: DEMO_DOCTOR.name,
              }
            : { id: "p-001", role: "patient", email, fullName: "Marcus Rivera" }

        return {
          token: `dev-${portal}-token`,
          refreshToken: `dev-${portal}-refresh`,
          user,
        }
      }

      return request<{ token: string; refreshToken: string; user: ApiUser }>(
        "/auth/login",
        {
          method: "POST",

          body: JSON.stringify({ email, password, portal }),
        },
      )
    },

    logout: () =>
      request<{ success: boolean }>("/auth/logout", { method: "POST" }),

    me: () => request<{ user: ApiUser }>("/auth/me"),

    changePassword: (password: string) =>
      request<{ success: boolean; message: string }>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ password }),
      }),

    refresh: (refreshToken: string) =>
      request<{ token: string; refreshToken: string }>("/auth/refresh", {
        method: "POST",

        body: JSON.stringify({ refreshToken }),
      }),

    recoverPassword: (email: string) =>
      request<{ success: boolean; message: string }>("/auth/recover-password", {
        method: "POST",

        body: JSON.stringify({ email }),
      }),
    getSettings: () =>
      isBackendConfigured()
        ? request<{ settings: Record<string, unknown> }>("/auth/me/settings")
        : Promise.resolve({ settings: {} }),
    updateSettings: (settings: Record<string, unknown>) =>
      isBackendConfigured()
        ? request<{ success: boolean; settings: Record<string, unknown> }>(
            "/auth/me/settings",
            {
              method: "PUT",
              body: JSON.stringify(settings),
            },
          )
        : Promise.resolve({ success: true, settings }),

    doctorInvitations: {
      list: (filter?: "pending" | "all") =>
        request<{
          success: boolean
          invitations: DoctorInvitation[]
          doctors?: DoctorInvitation[]
        }>(`/auth/doctor-invitations${filter ? `?filter=${filter}` : ""}`),
      create: (data: {
        workspaceId?: string
        email: string
        fullName: string
        temporaryPassword?: string
        sendInvitationEmail?: boolean
        approvalStatus?: "pending" | "approved"
      }) =>
        request<{
          success: boolean
          message: string
          user: { id: string; email: string }
        }>("/auth/doctor-invitations", {
          method: "POST",
          body: JSON.stringify(data),
        }),
      approve: (id: string) =>
        request<{ success: boolean; message: string }>(
          `/auth/doctor-invitations/${id}/approve`,
          { method: "POST" },
        ),
      reject: (id: string) =>
        request<{ success: boolean; message: string }>(
          `/auth/doctor-invitations/${id}/reject`,
          { method: "POST" },
        ),
      setTemporaryPassword: (id: string, temporaryPassword: string) =>
        request<{ success: boolean; message: string }>(
          `/auth/doctor-invitations/${id}/temporary-password`,
          {
            method: "POST",
            body: JSON.stringify({ temporaryPassword }),
          },
        ),
      resend: (id: string) =>
        request<{ success: boolean; message: string }>(
          `/auth/doctor-invitations/${id}/resend`,
          { method: "POST" },
        ),
    },

    orphans: {
      list: () =>
        request<{ success: boolean; orphans: OrphanRecord[] }>(
          "/auth/reconcile-orphans",
        ),
      cleanup: (
        orphanId: string,
        orphanType: "auth_user" | "profile" | "patient",
      ) =>
        request<{ success: boolean; message: string }>(
          "/auth/reconcile-orphans",
          {
            method: "POST",
            body: JSON.stringify({ orphanId, orphanType }),
          },
        ),
    },

    practiceCredentials: {
      list: () =>
        request<{
          credentials: Array<{
            id: string;
            email: string;
            password: string;
            role: string;
            created_at: string;
            updated_at: string;
          }>;
        }>("/auth/practice-credentials"),
    },
  },

  patients: {
    list: (statusFilter?: "active" | "discharged" | "all") =>
      isBackendConfigured()
        ? request<{ patients: ApiPatient[] }>(
            `/patients${statusFilter ? `?status=${statusFilter}` : ""}`,
          ).then(({ patients }) => ({
            patients: patients.map(normalizePatient),
          }))
        : Promise.resolve({ patients: DEMO_PATIENTS }),

    get: (id: string) =>
      isBackendConfigured()
        ? request<{ patient: ApiPatient }>(`/patients/${id}`).then(
            ({ patient }) => ({
              patient: normalizePatient(patient),
            }),
          )
        : Promise.resolve({
            patient:
              DEMO_PATIENTS.find(
                (patient) => patient.id === id || patient.patientId === id,
              ) ?? DEMO_PATIENTS[0],
          }),

    create: (data: {
      fullName: string
      dateOfBirth: string
      contactEmail: string
      conditions?: string[]
    }) =>
      isBackendConfigured()
        ? request<{ success: boolean; patient: typeof DEMO_PATIENTS[number] }>(
            "/patients",
            { method: "POST", body: JSON.stringify(data) },
          )
        : Promise.resolve({
            success: true,
            patient: {
              ...DEMO_PATIENTS[0],
              id: `demo-${Date.now()}`,
              patientId: `PT-${Date.now()}`,
              name: data.fullName,
              email: data.contactEmail,
              dob: data.dateOfBirth,
              conditions: data.conditions ?? [],
              status: "invited" as const,
            },
          }),

    resendInvite: (id: string) =>
      isBackendConfigured()
        ? request<{ success: boolean; message: string }>(
            `/patients/${id}/resend-invite`,
            { method: "POST" },
          )
        : Promise.resolve({
            success: true,
            message: "Demo invitation resent successfully.",
          }),

    updateConditionStatus: (
      patientId: string,
      conditionId: string,
      status: "active" | "resolved",
    ) =>
      isBackendConfigured()
        ? request<{
            success: boolean
            condition: {
              id: string
              patientId: string
              name: string
              status: "active" | "resolved"
              resolvedAt?: string | null
            }
          }>(`/patients/${patientId}/conditions/${conditionId}`, {
            method: "PATCH",
            body: JSON.stringify({ status }),
          })
        : Promise.resolve({
            success: true,
            condition: {
              id: conditionId,
              patientId,
              name: "Condition",
              status,
              resolvedAt:
                status === "resolved" ? new Date().toISOString() : null,
            },
          }),

    discharge: (
      patientId: string,
      data?: { dischargeNotes?: string; stopActiveMedications?: boolean },
    ) =>
      isBackendConfigured()
        ? request<{
            success: boolean
            patient: {
              id: string
              status: "discharged"
              dischargedAt: string
              dischargeNotes?: string | null
            }
          }>(`/patients/${patientId}/discharge`, {
            method: "POST",
            body: JSON.stringify(data ?? {}),
          })
        : Promise.resolve({
            success: true,
            patient: {
              id: patientId,
              status: "discharged" as const,
              dischargedAt: new Date().toISOString(),
              dischargeNotes: data?.dischargeNotes ?? null,
            },
          }),

    reactivate: (patientId: string) =>
      isBackendConfigured()
        ? request<{
            success: boolean
            patient: { id: string; status: "active" }
          }>(`/patients/${patientId}/reactivate`, {
            method: "POST",
          })
        : Promise.resolve({
            success: true,
            patient: { id: patientId, status: "active" as const },
          }),

    getVisits: (patientId: string) =>
      isBackendConfigured()
        ? request<{ visits: Record<string, unknown>[] }>(
            `/patients/${patientId}/visits`,
          ).then(({ visits }) => ({ visits: visits.map(normalizeVisit) }))
        : Promise.resolve({
            visits: DEMO_VISITS.filter(
              (visit) => visit.patientId === patientId || patientId === "p-001",
            ),
          }),

    getMedications: (patientId: string) =>
      isBackendConfigured()
        ? request<{
            medications: Array<{
              id: string
              name?: string
              dosage?: string
              form?: string
            }>
          }>(`/patients/${patientId}/medications`)
        : Promise.resolve({
            medications: DEMO_PRESCRIPTIONS.map((prescription) => ({
              id: prescription.id,
              name: prescription.medication.name,
              dosage: `${prescription.medication.strength}${prescription.medication.unit}`,
              form: prescription.medication.frequency,
            })),
          }),

    getPrescriptions: (patientId: string) =>
      isBackendConfigured()
        ? request<{ prescriptions: Record<string, unknown>[] }>(
            `/patients/${patientId}/prescriptions`,
          ).then(({ prescriptions }) => ({
            prescriptions: prescriptions.map(normalizePrescription),
          }))
        : Promise.resolve({
            prescriptions: DEMO_PRESCRIPTIONS,
          }),

    getDoseSchedules: (patientId: string, date?: string) =>
      isBackendConfigured()
        ? request<{
            patientId: string
            date: string
            schedules: PatientDailyDoseSchedule[]
            correlationId: string
          }>(
            `/patients/${patientId}/dose-schedules${date ? `?date=${encodeURIComponent(date)}` : ""}`,
          )
        : Promise.resolve({
            patientId,
            date: date || new Date().toISOString().split("T")[0],
            schedules: [],
            correlationId: `corr-demo-${Date.now()}`,
          }),

    getAdherence: (patientId: string) =>
      isBackendConfigured()
        ? request<PatientAdherenceSummary>(
            `/patients/${patientId}/adherence`,
          )
        : Promise.resolve<PatientAdherenceSummary>({
            patientId,
            score: 95,
            takenPercentage: 95,
            latePercentage: 0,
            missedPercentage: 5,
            skippedPercentage: 0,
            takenCount: 38,
            lateCount: 0,
            missedCount: 2,
            skippedCount: 0,
            currentStreakDays: 14,
            trend: "up",
            calculatedAt: new Date().toISOString(),
            logs: [],
            heatmapData: DEMO_ADHERENCE.heatmapData,
            sparklineData: [
              { date: "2026-06-15", value: 88 },
              { date: "2026-07-01", value: 90 },
              { date: "2026-08-01", value: 92 },
              { date: "2026-09-01", value: 95 },
            ],
          }),

    getAdherenceReports: (patientId: string) =>
      isBackendConfigured()
        ? request<{ success: boolean; reports: Report[] }>(
            `/patients/${patientId}/adherence-reports`,
          )
        : Promise.resolve({ success: true, reports: DEMO_REPORTS }),

    generateAdherenceReport: (
      patientId: string,
      period: "weekly" | "monthly",
      forceSend = true,
    ) =>
      isBackendConfigured()
        ? request<{ success: boolean; report: Report }>(
            `/patients/${patientId}/adherence-reports/generate`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ period, forceSend }),
            },
          )
        : Promise.resolve({ success: true, report: DEMO_REPORTS[0] }),

    getTransparency: (patientId: string) =>
      isBackendConfigured()
        ? request<PatientTransparencyResponse>(
            `/patients/${patientId}/transparency`,
          )
        : Promise.resolve<PatientTransparencyResponse>({
            patientId,
            consent: {
              id: "demo-consent",
              patientId,
              shareWithCareTeam: true,
              allowReminders: true,
              allowAiAnalysis: false,
              share_with_care_team: true,
              allow_reminders: true,
              allow_ai_analysis: false,
              updatedByProfileId: "prof-demo",
              updatedAt: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
            trustSignals: [
              {
                category: "Consent Enforcement",
                label: "Care Team Access",
                status: "verified",
                description: "Only authorized clinicians assigned to your care team may access your medical history.",
                lastVerifiedAt: new Date().toISOString(),
              },
              {
                category: "AI Advisory",
                label: "AI Analysis Consent",
                status: "active",
                description: "Diagnostic and pattern analysis algorithms only run when explicitly permitted by you.",
                lastVerifiedAt: new Date().toISOString(),
              },
              {
                category: "Audit Trail",
                label: "Immutable Audit Logging",
                status: "monitored",
                description: "Every access, update, and dose recorded is permanently logged for clinical integrity.",
                lastVerifiedAt: new Date().toISOString(),
              },
            ],
            recentAudits: [],
            assuranceScore: 100,
            freshnessTimestamp: new Date().toISOString(),
            correlationId: `corr-demo-${Date.now()}`,
          }),

    getConsent: (patientId: string) =>
      isBackendConfigured()
        ? request<{
            consent: {
              share_with_care_team?: boolean
              allow_reminders?: boolean
              allow_ai_analysis?: boolean
            } | null
          }>(`/patients/${patientId}/consent`)
        : Promise.resolve({
            consent: {
              share_with_care_team: true,
              allow_reminders: true,
              allow_ai_analysis: false,
            },
          }),

    updateConsent: (patientId: string, consent: Record<string, boolean>) =>
      isBackendConfigured()
        ? request<{ success: boolean; consent: Record<string, boolean> }>(
            `/patients/${patientId}/consent`,
            { method: "PUT", body: JSON.stringify(consent) },
          )
        : Promise.resolve({ success: true, consent }),

    getSettings: (patientId: string) =>
      isBackendConfigured()
        ? request<{ settings: unknown[] }>(`/patients/${patientId}/settings`)
        : Promise.resolve({ settings: [] }),

    updateSettings: (patientId: string, setting: Record<string, unknown>) =>
      isBackendConfigured()
        ? request<{ success: boolean; setting: unknown }>(
            `/patients/${patientId}/settings`,
            { method: "PUT", body: JSON.stringify(setting) },
          )
        : Promise.resolve({ success: true, setting }),
  },

  prescriptions: {
    approve: (
      id: string,
      payload?: {
        patientId?: string
        idempotencyKey?: string
        suggestion?: unknown
        editedValues?: Record<string, unknown>
        changes?: Record<string, unknown>
        reason?: string
        medication?: Record<string, unknown>
        visit?: {
          condition?: string
          symptoms?: string[]
          notes?: string
          proposedSolution?: string
          outcome?: string
        }
      },
    ) =>
      isBackendConfigured()
        ? request<{
            success: boolean
            prescription: Record<string, unknown>
            visit?: Record<string, unknown>
            revision?: PrescriptionRevision | null
            pipelineRunId?: string
            correlationId?: string
            message?: string
          }>(`/prescriptions/${id}/approve`, {
            method: "POST",
            body: JSON.stringify(payload ?? {}),
          }).then((res) => ({
            ...res,
            prescription: res.prescription
              ? normalizePrescription(res.prescription)
              : (res.prescription as unknown as Prescription),
            visit: res.visit ? normalizeVisit(res.visit) : undefined,
          }))
        : Promise.resolve<ApprovalResponse>({
            success: true,
            prescription: {
              id,
              status: "approved",
              suggestedBy: "ai",
              approvedBy: DEMO_DOCTOR.id,
              approvedAt: new Date().toISOString(),
              citations: [],
              revisions: [],
              medication: {
                id: `med-ai-${id}`,
                name: (payload?.suggestion as any)?.name ?? "Medication",
                genericName: (payload?.suggestion as any)?.genericName ?? "generic",
                strength: (payload?.suggestion as any)?.strength ?? "10mg",
                unit: (payload?.suggestion as any)?.unit ?? "mg",
                frequency: (payload?.suggestion as any)?.frequency ?? "daily",
                quantity: (payload?.suggestion as any)?.quantity ?? 30,
                duration: "30 days",
                instructions: "Take with food",
                startDate: new Date().toISOString().slice(0, 10),
                endDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
                status: "active",
                prescribedBy: DEMO_DOCTOR.name,
              },
            },
            visit: {
              id: `v-demo-${Date.now()}`,
              patientId: payload?.patientId || "p-001",
              date: new Date().toISOString().slice(0, 10),
              condition: payload?.visit?.condition || "Clinical Consultation & Prescribing",
              symptoms: payload?.visit?.symptoms || ["Headache"],
              notes: payload?.visit?.notes || "Doctor approved prescription",
              proposedSolution: payload?.visit?.proposedSolution || "Initiated medication",
              outcome: payload?.visit?.outcome || "Prescription approved",
              doctor: DEMO_DOCTOR.name,
            },
            correlationId: `corr-demo-${Date.now()}`,
          }),

    reject: (id: string) =>
      request<{ success: boolean; prescription: unknown }>(
        `/prescriptions/${id}/reject`,
        { method: "POST" },
      ),
  },

  doses: {
    log: (data: Record<string, unknown>) =>
      request<{ success: boolean; duplicated: boolean; dose: unknown }>(
        "/doses",
        {
          method: "POST",
          body: JSON.stringify({
            ...data,
            idempotencyKey:
              data.idempotencyKey ??
              `${String(data.patientId)}:${String(data.scheduleId)}:${String(data.status)}`,
          }),
        },
      ),
  },

  escalations: {
    list: (patientId?: string) =>
      request<{ escalations: unknown[] }>(
        patientId
          ? `/escalations?patientId=${encodeURIComponent(patientId)}`
          : "/escalations",
      ),
    acknowledge: (id: string) =>
      request<{ success: boolean; escalation: unknown }>(
        `/escalations/${id}/acknowledge`,
        { method: "POST" },
      ),
  },

  reports: {
    getUploadUrl: (data: Record<string, unknown>) =>
      request<{
        uploadUrl: string
        storagePath: string
        expiresInSeconds: number
      }>("/reports/upload-url", { method: "POST", body: JSON.stringify(data) }),

    create: (data: Record<string, unknown>) =>
      request<{ success: boolean; report: unknown }>("/reports", {
        method: "POST",
        body: JSON.stringify(data),
      }),

    list: (patientId: string) =>
      request<{ reports: unknown[] }>(
        `/reports?patientId=${encodeURIComponent(patientId)}`,
      ),

    getViewUrl: (reportId: string) =>
      request<{ signedUrl: string; expiresInSeconds: number }>(
        `/reports/${reportId}/view-url`,
      ),

    review: (reportId: string) =>
      request<{ success: boolean; report: unknown }>(
        `/reports/${reportId}/review`,
        { method: "PATCH" },
      ),
  },

  corrections: {
    create: (data: Record<string, unknown>) =>
      request<{ success: boolean; correction: unknown }>("/corrections", {
        method: "POST",
        body: JSON.stringify(data),
      }),

    list: (patientId: string) =>
      request<{ corrections: unknown[] }>(
        `/corrections?patientId=${encodeURIComponent(patientId)}`,
      ),

    updateStatus: (
      id: string,
      status: "under_review" | "resolved" | "rejected",
    ) =>
      request<{ success: boolean; correction: unknown }>(
        `/corrections/${id}/status`,
        { method: "PATCH", body: JSON.stringify({ status }) },
      ),
  },

  careTeam: {
    list: () =>
      isBackendConfigured()
        ? request<{ members: typeof DEMO_CARE_TEAM }>("/care-team")
        : Promise.resolve({ members: DEMO_CARE_TEAM }),
  },

  audit: {
    list: (params?: { action?: string; limit?: number }) => {
      const query = new URLSearchParams()

      if (params?.action) query.set("action", params.action)

      if (params?.limit) query.set("limit", String(params.limit))

      return request<{ events: unknown[] }>(`/audit?${query}`)
    },
  },

  doctor: {
    getDashboard: () =>
      isBackendConfigured()
        ? request<DoctorDashboardResponse>("/doctor/dashboard")
        : Promise.resolve<DoctorDashboardResponse>({
            patientCount: {
              value: DEMO_PATIENTS.length,
              availability: "available",
            },
            averageAdherence: {
              value:
                Math.round(
                  (DEMO_PATIENTS.reduce(
                    (sum, p) => sum + p.adherenceScore,
                    0,
                  ) /
                    DEMO_PATIENTS.length) *
                    10,
                ) / 10,
              availability: "available",
            },
            openEscalations: {
              value: DEMO_PATIENTS.filter((p) => p.hasEscalation).length,
              availability: "available",
            },
            remindersDelivered: { value: 1284, availability: "available" },
            recentActivity: [
              {
                id: "demo-act-1",
                type: "escalation_opened",
                description: "Missed dose pattern detected for Lisinopril",
                patientId: "p-001",
                patientName: "Marcus Rivera",
                timestamp: new Date(Date.now() - 3600000).toISOString(),
              },
              {
                id: "demo-act-2",
                type: "prescription_approved",
                description: "Prescription approved for Losartan 50mg",
                patientId: "p-001",
                patientName: "Marcus Rivera",
                timestamp: new Date(Date.now() - 7200000).toISOString(),
              },
            ],
            freshnessTimestamp: new Date().toISOString(),
            correlationId: `corr-demo-${Date.now()}`,
          }),

    getPipeline: (patientId: string) =>
      isBackendConfigured()
        ? request<PatientPipelineResponse>(
            `/doctor/patients/${patientId}/pipeline`,
          )
        : Promise.resolve<PatientPipelineResponse>({
            run: null,
            stages: [],
            correlationId: `corr-demo-${Date.now()}`,
          }),

    evaluateDailyPattern: (
      patientId: string,
      options?: {
        force?: boolean
        mockConsecutiveSkips?: number
        mockAdherenceRate?: number
      },
    ) =>
      isBackendConfigured()
        ? request<any>(
            `/doctor/patients/${patientId}/evaluate-daily-pattern`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(options ?? {}),
            },
          )
        : Promise.resolve<any>({
            success: true,
            patientId,
            adherenceScore: options?.mockAdherenceRate ?? 92,
            consecutiveSkips: options?.mockConsecutiveSkips ?? 0,
            level1Triggered: false,
            level2Triggered: false,
            warningSent: false,
            sosTriggered: false,
            guardianNotified: false,
            correlationId: `corr-demo-${Date.now()}`,
            evaluatedAt: new Date().toISOString(),
          }),

    respondToEscalation: (
      escalationId: string,
      action: "telehealth" | "nurse_call" | "adjust_medication" | "acknowledge",
      notes?: string,
    ) =>
      isBackendConfigured()
        ? request<{ success: boolean; escalation: any }>(
            `/doctor/escalations/${escalationId}/respond`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action, notes }),
            },
          )
        : Promise.resolve<{ success: boolean; escalation: any }>({
            success: true,
            escalation: {
              id: escalationId,
              status: action === "adjust_medication" ? "resolved" : "acknowledged",
              acknowledgedAt: new Date().toISOString(),
            },
          }),

    getSettings: () =>
      isBackendConfigured()
        ? request<DoctorSettingsResponse>("/doctor/settings")
        : Promise.resolve<DoctorSettingsResponse>({
            profile: {
              id: DEMO_DOCTOR.id,
              fullName: DEMO_DOCTOR.name,
              email: DEMO_DOCTOR.email,
              role: "doctor",
            },
            preferences: {
              displayName: DEMO_DOCTOR.name,
              specialty: DEMO_DOCTOR.specialty,
              phone: "+1 (555) 234-5678",
              notification: {
                channels: ["email", "push"],
                quietHoursStart: "22:00",
                quietHoursEnd: "07:00",
              },
            },
            correlationId: `corr-demo-${Date.now()}`,
          }),

    updateSettings: (preferences: Partial<DoctorProfilePreferences>) =>
      isBackendConfigured()
        ? request<DoctorSettingsResponse>("/doctor/settings", {
            method: "PUT",
            body: JSON.stringify(preferences),
          })
        : Promise.resolve<DoctorSettingsResponse>({
            profile: {
              id: DEMO_DOCTOR.id,
              fullName: preferences.displayName || DEMO_DOCTOR.name,
              email: DEMO_DOCTOR.email,
              role: "doctor",
            },
            preferences: {
              displayName: preferences.displayName || DEMO_DOCTOR.name,
              specialty: preferences.specialty || DEMO_DOCTOR.specialty,
              phone: preferences.phone || "",
              notification: preferences.notification || {
                channels: ["email", "push"],
                quietHoursStart: "22:00",
                quietHoursEnd: "07:00",
              },
            },
            correlationId: `corr-demo-${Date.now()}`,
          }),
  },
}
