/**
 * Types de la section « Sécurité » (rôles et permissions Spatie).
 * Les anciennes données fictives stockées dans localStorage ont été remplacées
 * par l'API : GET/POST/PUT/DELETE /api/roles et /api/permissions.
 */
export type {
  Permission as GedPermission,
  Role as GedPermissionRole,
} from "@/features/ged/api/types";
