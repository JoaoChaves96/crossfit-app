import type { ChipTone } from '@/components/cleanink';
import type { components } from '@/types/api.gen';

type GymMember = components['schemas']['GymMemberItemDto'];
type MembershipStatus = GymMember['membershipStatus'];

const MEMBERSHIP_CHIP: Record<MembershipStatus, { tone: ChipTone; label: string }> = {
  // No amber token exists in Clean Ink, so 'expiring' shares 'neutral' with
  // 'inactive'. Status.open green stays reserved for genuinely open status.
  active: { tone: 'open', label: 'Active' },
  expiring: { tone: 'neutral', label: 'Expiring' },
  expired: { tone: 'danger', label: 'Expired' },
  inactive: { tone: 'neutral', label: 'Suspended' },
};

export function membershipChipProps(status: MembershipStatus) {
  return MEMBERSHIP_CHIP[status] ?? MEMBERSHIP_CHIP.expired;
}
