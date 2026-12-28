import { createClient } from "@/lib/supabase/client";
import type { Tables } from "@/lib/supabase/types";
import type { GroupMember, UUID, WorkoutGroup } from "@/types";

type GroupRow = Tables<"groups">;
type GroupMemberRow = Tables<"group_members">;

export interface CurrentGroupMembership {
  member: GroupMember;
  group: WorkoutGroup;
}

function mapGroup(row: GroupRow): WorkoutGroup {
  return {
    id: row.id,
    name: row.name,
    inviteCode: row.invite_code,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isPersonal: row.is_personal,
    splitVersion: row.split_version,
    splitUpdatedAt: row.split_updated_at,
  };
}

function mapMember(row: GroupMemberRow): GroupMember {
  return {
    id: row.id,
    groupId: row.group_id,
    userId: row.user_id,
    role: row.role,
    joinedAt: row.joined_at,
    seenSplitVersion: row.seen_split_version,
  };
}

export async function fetchCurrentGroupMembership(
  userId: UUID,
): Promise<CurrentGroupMembership | null> {
  const supabase = createClient();
  const { data: memberRow, error: memberError } = await supabase
    .from("group_members")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();

  if (memberError) throw memberError;
  if (!memberRow) return null;

  const { data: groupRow, error: groupError } = await supabase
    .from("groups")
    .select("*")
    .eq("id", memberRow.group_id)
    .single();

  if (groupError) throw groupError;

  return {
    member: mapMember(memberRow),
    group: mapGroup(groupRow),
  };
}

export async function createSoloWorkspace(): Promise<WorkoutGroup> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("create_solo_workspace");

  if (error) throw new Error(error.message);
  if (!data) throw new Error("المساحة الشخصية اتعملت بس بياناتها مرجعتش. جرّب تاني.");
  return mapGroup(data);
}
