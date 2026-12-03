import i18n from '@/i18n';
import type { ChipTone } from '@/components/cleanink';
import type { components } from '@/types/api.gen';

type GymMember = components['schemas']['GymMemberItemDto'];
type MembershipStatus = GymMember['membershipStatus'];

const MEMBERSHIP_CHIP: Record<MembershipStatus, { tone: ChipTone; labelKey: string }> = {
  // No amber token exists in Clean Ink, so 'expiring' shares 'neutral' with
  // 'inactive'. Status.open green stays reserved for genuinely open status.
  active: { tone: 'open', labelKey: 'membership.active' },
  expiring: { tone: 'neutral', labelKey: 'membership.expiring' },
  expired: { tone: 'danger', labelKey: 'membership.expired' },
  inactive: { tone: 'neutral', labelKey: 'membership.suspended' },
};

export function membershipChipProps(status: MembershipStatus) {
  const { tone, labelKey } = MEMBERSHIP_CHIP[status] ?? MEMBERSHIP_CHIP.expired;
  return { tone, label: i18n.t(labelKey) };
}
