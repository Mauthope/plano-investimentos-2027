export type UserRole = "director" | "editor" | "viewer";

export interface SessionUser {
  userId: string;
  username: string;
  displayName: string;
  role: UserRole;
}

export interface AppUserRecord {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  password_hash: string;
  is_active: boolean;
  session_version: number;
}

export interface PublicUserRecord {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUserId: string | null;
  actorUsername: string | null;
  actorDisplayName: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}
