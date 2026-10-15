/**
 * Database types.
 *
 * NOTE: This file is normally GENERATED from the live schema with:
 *   pnpm db:types   (supabase gen types typescript --local)
 *
 * It is hand-authored here for the tables that exist so far (Phase 0 base
 * migration). Regenerate it after applying new migrations so it stays in sync.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Visibility = "public" | "unlisted" | "private";
export type JoinMode = "open" | "code" | "invite" | "disabled";
export type LeaderboardVisibility = "everyone" | "members" | "hidden";
export type LeaderboardNameMode = "full" | "first_initial" | "nickname";
export type MemberRole = "owner" | "admin" | "student";
export type MemberStatus = "invited" | "active" | "suspended";
export type Importance = "normal" | "important" | "urgent";
export type ContentStatus = "draft" | "published" | "archived";
export type ResourceType =
  | "link"
  | "document"
  | "pdf"
  | "presentation"
  | "repo"
  | "download"
  | "tool"
  | "website";
export type MediaType = "image" | "video_file" | "embed";
export type AssignmentStatus = "draft" | "published" | "closed" | "archived";
export type LatePolicy = "block" | "allow" | "allow_marked";
export type ResubmissionPolicy = "disallow" | "until_due" | "until_approved" | "always";
export type AttachmentType = "file" | "link";
export type SubmissionStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "needs_changes"
  | "approved"
  | "rejected";
export type FeedbackDecision = "comment" | "approve" | "request_changes" | "reject";
export type XpEventType =
  | "assignment_approved"
  | "approved_bonus"
  | "badge_reward"
  | "owner_correction"
  | "xp_reversal";
export type BadgeRuleType =
  | "first_approved"
  | "n_approved"
  | "resource_assignment"
  | "early_bird"
  | "perfect_week"
  | "xp_milestone"
  | "manual";
export type ClassSessionStatus = "scheduled" | "completed" | "cancelled" | "rescheduled";
export type AttendanceStatus = "present" | "late" | "absent" | "excused";
/** Who recorded it: the student tapping in, or a teacher. */
export type AttendanceSource = "self" | "teacher";
// 0031_fees
export type FeeCycle = "monthly" | "once";
export type FeeDueStatus = "open" | "paid" | "waived" | "cancelled";
export type FeePaymentStatus = "pending" | "confirmed" | "rejected" | "void";
export type FeePaymentMethod = "cash" | "bank" | "easypaisa" | "jazzcash" | "raast" | "card" | "other";
export type NotificationType =
  | "new_assignment"
  | "assignment_updated"
  | "new_announcement"
  | "announcement_updated"
  | "new_submission"
  | "due_soon"
  | "submission_approved"
  | "submission_rejected"
  | "changes_requested"
  | "badge_unlocked"
  | "level_gained"
  | "invited"
  | "role_changed"
  // 0018_notification_routes
  | "class_scheduled"
  | "class_reminder"
  | "class_started"
  | "class_cancelled"
  | "class_rescheduled"
  | "new_resource"
  | "new_media"
  | "feedback_received"
  | "xp_awarded"
  | "member_joined"
  | "poked"
  // 0031_fees
  | "fee_due"
  | "fee_claimed"
  | "fee_confirmed"
  | "fee_rejected"
  // 0032_weekly_round
  | "weekly_note";

export type SubmissionConfig = {
  types: ("text" | "url" | "file")[];
  max_files: number;
  allowed_ext: string[];
  max_bytes: number;
};

export type SubmissionFileInput = {
  storage_path: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
};

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          username: string | null;
          avatar_url: string | null;
          last_seen_at: string | null;
          /** Mirrors auth.users.is_anonymous (migration 0030). */
          is_guest: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          username?: string | null;
          avatar_url?: string | null;
          last_seen_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          username?: string | null;
          avatar_url?: string | null;
          last_seen_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      teacher_pokes: {
        Row: {
          id: string;
          portal_id: string;
          teacher_id: string;
          poker_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          teacher_id: string;
          poker_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          portal_id?: string;
          teacher_id?: string;
          poker_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      portals: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          slug: string;
          description: string | null;
          icon: string | null;
          icon_path: string | null;
          cover_path: string | null;
          accent: string | null;
          visibility: Visibility;
          join_mode: JoinMode;
          join_code_hash: string | null;
          leaderboard_visibility: LeaderboardVisibility;
          leaderboard_name_mode: LeaderboardNameMode;
          default_meet_url: string | null;
          class_join_lead_minutes: number;
          class_timezone: string | null;
          course_intro_md: string | null;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          slug: string;
          description?: string | null;
          icon?: string | null;
          icon_path?: string | null;
          cover_path?: string | null;
          accent?: string | null;
          visibility?: Visibility;
          join_mode?: JoinMode;
          join_code_hash?: string | null;
          leaderboard_visibility?: LeaderboardVisibility;
          leaderboard_name_mode?: LeaderboardNameMode;
          default_meet_url?: string | null;
          class_join_lead_minutes?: number;
          class_timezone?: string | null;
          course_intro_md?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["portals"]["Insert"]>;
        Relationships: [];
      };
      portal_members: {
        Row: {
          portal_id: string;
          user_id: string;
          role: MemberRole;
          status: MemberStatus;
          nickname: string | null;
          joined_at: string | null;
          created_at: string;
        };
        Insert: {
          portal_id: string;
          user_id: string;
          role: MemberRole;
          status?: MemberStatus;
          nickname?: string | null;
          joined_at?: string | null;
          created_at?: string;
        };
        Update: {
          role?: MemberRole;
          status?: MemberStatus;
          nickname?: string | null;
          joined_at?: string | null;
        };
        Relationships: [];
      };
      announcements: {
        Row: {
          id: string;
          portal_id: string;
          title: string;
          body: string;
          importance: Importance;
          is_pinned: boolean;
          status: ContentStatus;
          publish_at: string | null;
          related_link: string | null;
          attachment_path: string | null;
          created_by: string;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
          archived_at: string | null;
        };
        Insert: {
          id?: string;
          portal_id: string;
          title: string;
          body: string;
          importance?: Importance;
          is_pinned?: boolean;
          status?: ContentStatus;
          publish_at?: string | null;
          related_link?: string | null;
          attachment_path?: string | null;
          created_by: string;
          updated_by?: string | null;
          archived_at?: string | null;
        };
        Update: {
          title?: string;
          body?: string;
          importance?: Importance;
          is_pinned?: boolean;
          status?: ContentStatus;
          publish_at?: string | null;
          related_link?: string | null;
          attachment_path?: string | null;
          updated_by?: string | null;
          archived_at?: string | null;
        };
        Relationships: [];
      };
      resources: {
        Row: {
          id: string;
          portal_id: string;
          title: string;
          description: string | null;
          resource_type: ResourceType;
          url: string | null;
          storage_path: string | null;
          thumbnail_path: string | null;
          category: string | null;
          is_featured: boolean;
          status: ContentStatus;
          sort_order: number;
          created_by: string;
          class_session_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          title: string;
          description?: string | null;
          resource_type?: ResourceType;
          url?: string | null;
          storage_path?: string | null;
          thumbnail_path?: string | null;
          category?: string | null;
          is_featured?: boolean;
          status?: ContentStatus;
          sort_order?: number;
          created_by: string;
          class_session_id?: string | null;
        };
        Update: {
          class_session_id?: string | null;
          title?: string;
          description?: string | null;
          resource_type?: ResourceType;
          url?: string | null;
          storage_path?: string | null;
          thumbnail_path?: string | null;
          category?: string | null;
          is_featured?: boolean;
          status?: ContentStatus;
          sort_order?: number;
        };
        Relationships: [];
      };
      media_items: {
        Row: {
          id: string;
          portal_id: string;
          title: string;
          caption: string | null;
          media_type: MediaType;
          source_url: string | null;
          storage_path: string | null;
          thumbnail_path: string | null;
          category: string | null;
          status: ContentStatus;
          sort_order: number;
          created_by: string;
          class_session_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          title: string;
          caption?: string | null;
          media_type: MediaType;
          source_url?: string | null;
          storage_path?: string | null;
          thumbnail_path?: string | null;
          category?: string | null;
          status?: ContentStatus;
          sort_order?: number;
          created_by: string;
          class_session_id?: string | null;
        };
        Update: {
          class_session_id?: string | null;
          title?: string;
          caption?: string | null;
          media_type?: MediaType;
          source_url?: string | null;
          storage_path?: string | null;
          thumbnail_path?: string | null;
          category?: string | null;
          status?: ContentStatus;
          sort_order?: number;
        };
        Relationships: [];
      };
      assignments: {
        Row: {
          id: string;
          portal_id: string;
          title: string;
          summary: string | null;
          instructions: string | null;
          due_at: string | null;
          points: number | null;
          xp_reward: number;
          badge_reward_id: string | null;
          submission_config: SubmissionConfig;
          late_policy: LatePolicy;
          resubmission_policy: ResubmissionPolicy;
          early_deadline_at: string | null;
          status: AssignmentStatus;
          created_by: string;
          class_session_id: string | null;
          updated_by: string | null;
          published_at: string | null;
          due_reminded_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          title: string;
          summary?: string | null;
          instructions?: string | null;
          due_at?: string | null;
          points?: number | null;
          xp_reward?: number;
          badge_reward_id?: string | null;
          submission_config?: SubmissionConfig;
          late_policy?: LatePolicy;
          resubmission_policy?: ResubmissionPolicy;
          early_deadline_at?: string | null;
          status?: AssignmentStatus;
          created_by: string;
          class_session_id?: string | null;
          updated_by?: string | null;
          published_at?: string | null;
          due_reminded_at?: string | null;
        };
        Update: {
          class_session_id?: string | null;
          title?: string;
          summary?: string | null;
          instructions?: string | null;
          due_at?: string | null;
          points?: number | null;
          xp_reward?: number;
          badge_reward_id?: string | null;
          submission_config?: SubmissionConfig;
          late_policy?: LatePolicy;
          resubmission_policy?: ResubmissionPolicy;
          early_deadline_at?: string | null;
          status?: AssignmentStatus;
          updated_by?: string | null;
          published_at?: string | null;
          due_reminded_at?: string | null;
        };
        Relationships: [];
      };
      assignment_attachments: {
        Row: {
          id: string;
          assignment_id: string;
          type: AttachmentType;
          title: string | null;
          url_or_storage_path: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          assignment_id: string;
          type: AttachmentType;
          title?: string | null;
          url_or_storage_path: string;
        };
        Update: { title?: string | null };
        Relationships: [];
      };
      submissions: {
        Row: {
          id: string;
          portal_id: string;
          assignment_id: string;
          student_id: string;
          current_version: number;
          status: SubmissionStatus;
          submitted_at: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          assignment_id: string;
          student_id: string;
          current_version?: number;
          status?: SubmissionStatus;
          submitted_at?: string | null;
        };
        Update: {
          status?: SubmissionStatus;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
        };
        Relationships: [];
      };
      submission_versions: {
        Row: {
          id: string;
          submission_id: string;
          version_number: number;
          text_response: string | null;
          url_response: string | null;
          submitted_at: string;
          created_at: string;
        };
        Insert: {
          submission_id: string;
          version_number: number;
          text_response?: string | null;
          url_response?: string | null;
        };
        Update: { text_response?: string | null; url_response?: string | null };
        Relationships: [];
      };
      submission_files: {
        Row: {
          id: string;
          submission_version_id: string;
          storage_path: string;
          original_name: string;
          mime_type: string;
          size_bytes: number;
          created_at: string;
        };
        Insert: {
          submission_version_id: string;
          storage_path: string;
          original_name: string;
          mime_type: string;
          size_bytes: number;
        };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      submission_feedback: {
        Row: {
          id: string;
          submission_id: string;
          author_id: string;
          message: string;
          decision: FeedbackDecision;
          created_at: string;
        };
        Insert: {
          submission_id: string;
          author_id: string;
          message: string;
          decision: FeedbackDecision;
        };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      xp_events: {
        Row: {
          id: string;
          portal_id: string;
          user_id: string;
          amount: number;
          event_type: XpEventType;
          assignment_id: string | null;
          submission_id: string | null;
          badge_id: string | null;
          created_by: string | null;
          reason: string | null;
          idempotency_key: string;
          created_at: string;
        };
        Insert: {
          portal_id: string;
          user_id: string;
          amount: number;
          event_type: XpEventType;
          idempotency_key: string;
          assignment_id?: string | null;
          submission_id?: string | null;
          badge_id?: string | null;
          created_by?: string | null;
          reason?: string | null;
        };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      badges: {
        Row: {
          id: string;
          portal_id: string | null;
          name: string;
          description: string | null;
          icon: string | null;
          rule_type: BadgeRuleType;
          rule_config: Json;
          xp_reward: number;
          is_active: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          portal_id: string | null;
          name: string;
          rule_type: BadgeRuleType;
          description?: string | null;
          icon?: string | null;
          rule_config?: Json;
          xp_reward?: number;
          is_active?: boolean;
          created_by?: string | null;
        };
        Update: {
          name?: string;
          description?: string | null;
          icon?: string | null;
          rule_config?: Json;
          xp_reward?: number;
          is_active?: boolean;
        };
        Relationships: [];
      };
      user_badges: {
        Row: {
          id: string;
          portal_id: string;
          user_id: string;
          badge_id: string;
          awarded_by: string | null;
          awarded_at: string;
          source_reference: string | null;
        };
        Insert: {
          portal_id: string;
          user_id: string;
          badge_id: string;
          awarded_by?: string | null;
          source_reference?: string | null;
        };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      leaderboard_totals: {
        Row: {
          portal_id: string;
          user_id: string;
          total_xp: number;
          updated_at: string;
        };
        Insert: { portal_id: string; user_id: string; total_xp?: number };
        Update: { total_xp?: number };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          portal_id: string;
          actor_id: string | null;
          action: string;
          entity_type: string | null;
          entity_id: string | null;
          safe_metadata: Json | null;
          created_at: string;
        };
        Insert: {
          portal_id: string;
          action: string;
          actor_id?: string | null;
          entity_type?: string | null;
          entity_id?: string | null;
          safe_metadata?: Json | null;
        };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          portal_id: string;
          user_id: string;
          type: NotificationType;
          payload: Json;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          portal_id: string;
          user_id: string;
          type: NotificationType;
          payload?: Json;
        };
        Update: { read_at?: string | null };
        Relationships: [];
      };
      // 0027_email_notifications
      email_prefs: {
        Row: {
          user_id: string;
          enabled: boolean;
          muted_types: NotificationType[];
          // A credential. Only the email delivery path (service role, after the
          // response) ever selects it; what keeps it out of a browser is the
          // revoke in 0027, which denies the whole table to anon and
          // authenticated, not this type.
          unsub_token: string;
          created_at: string;
          updated_at: string;
        };
        Insert: { user_id: string; unsub_token: string; enabled?: boolean; muted_types?: NotificationType[] };
        Update: { enabled?: boolean; muted_types?: NotificationType[] };
        Relationships: [];
      };
      notification_emails: {
        Row: {
          notification_id: string;
          status: "pending" | "sent" | "failed";
          provider_id: string | null;
          error: string | null;
          created_at: string;
        };
        Insert: { notification_id: string; status?: "pending" | "sent" | "failed" };
        Update: { status?: "pending" | "sent" | "failed"; provider_id?: string | null; error?: string | null };
        Relationships: [];
      };
      portal_invites: {
        Row: {
          id: string;
          portal_id: string;
          token: string;
          role: MemberRole;
          created_by: string | null;
          expires_at: string | null;
          max_uses: number | null;
          uses: number;
          created_at: string;
        };
        Insert: {
          portal_id: string;
          token: string;
          role: MemberRole;
          created_by?: string | null;
          expires_at?: string | null;
          max_uses?: number | null;
        };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      class_sessions: {
        Row: {
          id: string;
          portal_id: string;
          title: string;
          topic: string | null;
          starts_at: string;
          duration_minutes: number;
          meet_url: string | null;
          status: ClassSessionStatus;
          status_reason: string | null;
          moved_from: string | null;
          is_published: boolean;
          position: number;
          reminded_at: string | null;
          live_notified_at: string | null;
          created_by: string;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
          series_id: string | null;
          series_slot: string | null;
          detached: boolean;
          module_id: string | null;
        };
        Insert: {
          id?: string;
          portal_id: string;
          title: string;
          topic?: string | null;
          starts_at: string;
          duration_minutes?: number;
          meet_url?: string | null;
          status?: ClassSessionStatus;
          status_reason?: string | null;
          moved_from?: string | null;
          is_published?: boolean;
          position?: number;
          reminded_at?: string | null;
          live_notified_at?: string | null;
          created_by: string;
          updated_by?: string | null;
          series_id?: string | null;
          series_slot?: string | null;
          detached?: boolean;
          module_id?: string | null;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["class_sessions"]["Insert"], "portal_id" | "created_by">>;
        Relationships: [];
      };
      course_modules: {
        Row: {
          id: string;
          portal_id: string;
          position: number;
          title: string;
          summary: string | null;
          body_md: string;
          outcomes: string[];
          is_published: boolean;
          created_by: string;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          position?: number;
          title: string;
          summary?: string | null;
          body_md?: string;
          outcomes?: string[];
          is_published?: boolean;
          created_by: string;
          updated_by?: string | null;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["course_modules"]["Insert"], "portal_id" | "created_by">>;
        Relationships: [];
      };
      course_lessons: {
        Row: {
          id: string;
          portal_id: string;
          module_id: string | null;
          class_session_id: string | null;
          position: number;
          title: string;
          summary: string | null;
          body_md: string;
          practice_md: string | null;
          urdu_md: string | null;
          estimated_minutes: number | null;
          is_published: boolean;
          created_by: string;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          module_id?: string | null;
          class_session_id?: string | null;
          position?: number;
          title: string;
          summary?: string | null;
          body_md?: string;
          practice_md?: string | null;
          urdu_md?: string | null;
          estimated_minutes?: number | null;
          is_published?: boolean;
          created_by: string;
          updated_by?: string | null;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["course_lessons"]["Insert"], "portal_id" | "created_by">>;
        Relationships: [];
      };
      course_quizzes: {
        Row: {
          id: string;
          portal_id: string;
          lesson_id: string | null;
          title: string;
          intro: string | null;
          xp_reward: number;
          pass_percent: number;
          is_published: boolean;
          created_by: string;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          lesson_id?: string | null;
          title: string;
          intro?: string | null;
          xp_reward?: number;
          pass_percent?: number;
          is_published?: boolean;
          created_by: string;
          updated_by?: string | null;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["course_quizzes"]["Insert"], "portal_id" | "created_by">>;
        Relationships: [];
      };
      course_quiz_questions: {
        Row: {
          id: string;
          portal_id: string;
          quiz_id: string;
          position: number;
          prompt: string;
          hint: string | null;
          explanation: string | null;
          /** Holds the answer key: readable by teachers only. */
          options: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          quiz_id: string;
          position?: number;
          prompt: string;
          hint?: string | null;
          explanation?: string | null;
          options: Json;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["course_quiz_questions"]["Insert"], "portal_id">>;
        Relationships: [];
      };
      course_quiz_attempts: {
        Row: {
          id: string;
          portal_id: string;
          quiz_id: string;
          user_id: string;
          score: number;
          total: number;
          passed: boolean;
          xp_awarded: number;
          answers: Json;
          created_at: string;
        };
        /** Written by submit_quiz() only; there is no client insert policy. */
        Insert: never;
        Update: never;
        Relationships: [];
      };
      class_series: {
        Row: {
          id: string;
          portal_id: string;
          title_prefix: string;
          rrule: string;
          start_date: string;
          start_time: string;
          duration_minutes: number;
          timezone: string;
          meet_url: string | null;
          created_by: string;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          title_prefix?: string;
          rrule: string;
          start_date: string;
          start_time: string;
          duration_minutes?: number;
          timezone: string;
          meet_url?: string | null;
          created_by: string;
          updated_by?: string | null;
        };
        Update: Partial<Omit<Database["public"]["Tables"]["class_series"]["Insert"], "portal_id" | "created_by">>;
        Relationships: [];
      };
      class_attendance: {
        Row: {
          id: string;
          portal_id: string;
          class_session_id: string;
          user_id: string;
          status: AttendanceStatus;
          source: AttendanceSource;
          note: string | null;
          marked_by: string | null;
          marked_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          portal_id: string;
          class_session_id: string;
          user_id: string;
          status: AttendanceStatus;
          source?: AttendanceSource;
          note?: string | null;
          marked_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["class_attendance"]["Insert"]>;
        Relationships: [];
      };
      // 0031_fees: written only through the fees_* functions.
      fee_plans: {
        Row: {
          portal_id: string;
          currency: string;
          amount_minor: number;
          cycle: FeeCycle;
          due_day: number;
          starts_on: string;
          instructions: string | null;
          is_active: boolean;
          next_receipt: number;
          created_by: string | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      fee_students: {
        Row: {
          portal_id: string;
          user_id: string;
          amount_minor: number | null;
          waived: boolean;
          note: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      fee_dues: {
        Row: {
          id: string;
          portal_id: string;
          user_id: string;
          period: string;
          label: string;
          amount_minor: number;
          currency: string;
          due_on: string;
          status: FeeDueStatus;
          note: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      // 0032_weekly_round: written only through weekly_note_save / family_link_*.
      weekly_notes: {
        Row: {
          id: string;
          portal_id: string;
          user_id: string;
          week_start: string;
          body: string;
          status: "sent" | "skipped";
          channel: "whatsapp" | "copied" | null;
          signals: Json | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      family_links: {
        Row: {
          id: string;
          portal_id: string;
          user_id: string;
          token_hash: string;
          created_by: string | null;
          created_at: string;
          revoked_at: string | null;
          last_opened_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      fee_payments: {
        Row: {
          id: string;
          portal_id: string;
          due_id: string;
          user_id: string;
          amount_minor: number;
          method: FeePaymentMethod;
          reference: string | null;
          paid_on: string;
          proof_path: string | null;
          status: FeePaymentStatus;
          source: "student" | "teacher";
          receipt_no: number | null;
          note: string | null;
          recorded_by: string | null;
          decided_by: string | null;
          decided_at: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      weekly_note_save: {
        Args: {
          p_portal: string;
          p_user: string;
          p_week_start: string;
          p_body: string;
          p_status: "sent" | "skipped";
          p_channel?: "whatsapp" | "copied" | null;
          p_signals?: Json | null;
        };
        Returns: Database["public"]["Tables"]["weekly_notes"]["Row"];
      };
      family_link_create: {
        Args: { p_portal: string; p_user: string; p_id: string; p_token_hash: string };
        Returns: Database["public"]["Tables"]["family_links"]["Row"];
      };
      family_link_revoke: {
        Args: { p_portal: string; p_user: string };
        Returns: number;
      };
      family_report: {
        Args: { p_token_hash: string };
        Returns: Json | null;
      };
      fees_save_plan: {
        Args: {
          p_portal: string;
          p_amount_minor: number;
          p_currency: string;
          p_cycle: FeeCycle;
          p_due_day: number;
          p_starts_on: string;
          p_instructions: string | null;
          p_active?: boolean;
        };
        Returns: Database["public"]["Tables"]["fee_plans"]["Row"];
      };
      fees_set_student: {
        Args: { p_portal: string; p_user: string; p_amount_minor: number | null; p_waived: boolean; p_note?: string | null };
        Returns: Database["public"]["Tables"]["fee_students"]["Row"];
      };
      fees_bill: {
        Args: { p_portal: string; p_period: string };
        Returns: number;
      };
      fees_record_payment: {
        Args: {
          p_due: string;
          p_amount_minor: number;
          p_method: FeePaymentMethod;
          p_reference: string | null;
          p_paid_on: string | null;
          p_note?: string | null;
        };
        Returns: Database["public"]["Tables"]["fee_payments"]["Row"];
      };
      fees_claim_payment: {
        Args: {
          p_due: string;
          p_amount_minor: number;
          p_method: FeePaymentMethod;
          p_reference: string | null;
          p_paid_on: string | null;
          p_proof_path?: string | null;
        };
        Returns: Database["public"]["Tables"]["fee_payments"]["Row"];
      };
      fees_decide_payment: {
        Args: { p_payment: string; p_confirm: boolean; p_reason?: string | null };
        Returns: Database["public"]["Tables"]["fee_payments"]["Row"];
      };
      fees_set_due: {
        Args: { p_due: string; p_status: FeeDueStatus; p_note?: string | null };
        Returns: Database["public"]["Tables"]["fee_dues"]["Row"];
      };
      fees_void_payment: {
        Args: { p_payment: string; p_reason: string };
        Returns: Database["public"]["Tables"]["fee_payments"]["Row"];
      };
      attendance_check_in: {
        Args: { p_class: string };
        Returns: Database["public"]["Tables"]["class_attendance"]["Row"];
      };
      attendance_mark: {
        Args: { p_class: string; p_user: string; p_status: AttendanceStatus; p_note?: string | null };
        Returns: Database["public"]["Tables"]["class_attendance"]["Row"];
      };
      attendance_mark_many: {
        Args: { p_class: string; p_marks: Json };
        Returns: number;
      };
      quiz_questions_for_student: {
        Args: { p_quiz: string };
        Returns: {
          id: string;
          position: number;
          prompt: string;
          hint: string | null;
          /** "multi" when more than one option is correct. */
          kind: "single" | "multi";
          /** Options with the answer key removed. */
          options: { id: string; text: string }[];
        }[];
      };
      submit_quiz: {
        Args: { p_quiz: string; p_answers: Json };
        Returns: {
          attempt_id: string;
          score: number;
          total: number;
          percent: number;
          passed: boolean;
          xp_awarded: number;
          review: { question_id: string; correct: boolean; correct_option_ids: string[]; explanation: string | null }[];
        };
      };
      search_portal: {
        Args: { p_portal: string; p_query: string; p_limit?: number };
        Returns: {
          kind: "class" | "assignment" | "announcement" | "resource" | "media" | "module" | "lesson";
          source_id: string;
          class_session_id: string | null;
          title: string;
          snippet: string | null;
          url_path: string;
          starts_at: string | null;
          rank: number;
        }[];
      };
      is_portal_member: {
        Args: { p_portal: string };
        Returns: boolean;
      };
      poke_teacher: {
        Args: { p_portal: string; p_teacher: string };
        Returns: number;
      };
      portal_poke_counts: {
        Args: { p_portal: string };
        Returns: { teacher_id: string; pokes: number }[];
      };
      portal_role: {
        Args: { p_portal: string };
        Returns: MemberRole | null;
      };
      is_active_admin: {
        Args: { p_portal: string };
        Returns: boolean;
      };
      is_portal_owner: {
        Args: { p_portal: string };
        Returns: boolean;
      };
      create_portal: {
        Args: {
          p_name: string;
          p_slug: string;
          p_description: string | null;
          p_icon: string | null;
          p_accent: string | null;
          p_visibility: Visibility;
          p_join_mode: JoinMode;
          p_join_code_hash: string | null;
        };
        Returns: Database["public"]["Tables"]["portals"]["Row"];
      };
      join_portal: {
        Args: { p_slug: string; p_code_hash: string | null };
        Returns: Database["public"]["Tables"]["portal_members"]["Row"];
      };
      transfer_ownership: {
        Args: { p_portal: string; p_new_owner: string };
        Returns: undefined;
      };
      portal_published_readable: {
        Args: { p_portal: string };
        Returns: boolean;
      };
      submission_visible: {
        Args: { p_submission: string };
        Returns: boolean;
      };
      submission_version_visible: {
        Args: { p_version: string };
        Returns: boolean;
      };
      submit_assignment: {
        Args: {
          p_assignment: string;
          p_text: string | null;
          p_url: string | null;
          p_files: SubmissionFileInput[] | null;
        };
        Returns: Database["public"]["Tables"]["submissions"]["Row"];
      };
      award_xp: {
        Args: {
          p_portal: string;
          p_user: string;
          p_amount: number;
          p_event_type: XpEventType;
          p_assignment: string | null;
          p_submission: string | null;
          p_badge: string | null;
          p_created_by: string | null;
          p_reason: string | null;
          p_idempotency_key: string;
        };
        Returns: boolean;
      };
      evaluate_badges: {
        Args: { p_portal: string; p_user: string };
        Returns: undefined;
      };
      check_rate_limit: {
        Args: { p_bucket: string; p_max: number; p_window_seconds: number };
        Returns: boolean;
      };
      redeem_invite: {
        Args: { p_token: string };
        Returns: string;
      };
      // 0027_email_notifications — service role only, never called from a browser.
      email_recipients: {
        Args: { p_notifications: string[] };
        Returns: {
          notification_id: string;
          user_id: string;
          email: string;
          display_name: string | null;
          portal_id: string;
          portal_name: string;
          portal_slug: string;
          type: NotificationType;
          payload: Json;
          unsub_token: string;
        }[];
      };
      email_unsubscribe: {
        Args: { p_token: string; p_type?: NotificationType | null };
        Returns: boolean;
      };
      invite_info: {
        Args: { p_token: string };
        Returns: {
          portal_name: string;
          portal_slug: string;
          invite_role: MemberRole;
          valid: boolean;
        }[];
      };
    };
    Enums: {
      visibility: Visibility;
      join_mode: JoinMode;
      leaderboard_visibility: LeaderboardVisibility;
      leaderboard_name_mode: LeaderboardNameMode;
      member_role: MemberRole;
      member_status: MemberStatus;
      importance: Importance;
      content_status: ContentStatus;
      resource_type: ResourceType;
      media_type: MediaType;
      assignment_status: AssignmentStatus;
      late_policy: LatePolicy;
      resubmission_policy: ResubmissionPolicy;
      attachment_type: AttachmentType;
      submission_status: SubmissionStatus;
      feedback_decision: FeedbackDecision;
      xp_event_type: XpEventType;
      badge_rule_type: BadgeRuleType;
      notification_type: NotificationType;
      class_session_status: ClassSessionStatus;
    };
    CompositeTypes: { [_ in never]: never };
  };
}
