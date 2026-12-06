import React, { useState } from 'react';
import { View, TouchableOpacity, Modal, TextInput, Clipboard } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/hooks/useLocale';
import { LOCALE_LABELS, type Locale } from '@/i18n/locales';
import { createApiClient } from '@/utils/api-client';
import { showError } from '@/utils/alert';
import { components } from '@/types/api.gen';
import { Ink } from '@/constants/design';
import { Text, Icon, Button, SelectField } from '@/components/cleanink';
import { styles } from '@/screen-styles/invites.styles';

type InviteResponse = components['schemas']['InviteResponseDto'];
type CreateInviteDto = components['schemas']['CreateInviteDto'];

export interface LocalInvite {
  token: string;
  inviteLink: string;
  inviteeEmail: string;
  expiresAt: string;
  createdAt: string;
  status: 'pending' | 'accepted' | 'expired';
  /** Name of the plan the owner chose for this invite, if any. */
  membershipPlanName?: string | null;
}

interface CreateInviteModalProps {
  visible: boolean;
  gymId: string;
  token: string;
  prefillEmail?: string;
  /** Owners only: lets the invite carry a plan that starts when it is accepted. */
  canPickPlan?: boolean;
  onClose: () => void;
  onSuccess: (invite: LocalInvite) => void;
}

export function CreateInviteModal({ visible, gymId, token, prefillEmail = '', canPickPlan = false, onClose, onSuccess }: CreateInviteModalProps) {
  const { t } = useTranslation();
  const { locale: userLocale } = useLocale();
  const [email, setEmail] = useState(prefillEmail);
  // The invite email is sent in this language; it starts as the inviter's own.
  const [inviteLocale, setInviteLocale] = useState<Locale>(userLocale);
  const [isSending, setIsSending] = useState(false);
  const [createdInvite, setCreatedInvite] = useState<InviteResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [plans, setPlans] = useState<{ id: string; name: string }[]>([]);
  // '' is "No plan"; the field is then left out of the request.
  const [planId, setPlanId] = useState('');

  React.useEffect(() => {
    if (!visible || !canPickPlan) return;
    (async () => {
      try {
        const res = await createApiClient({ token }).get<{
          plans?: { id: string; name: string; status: string }[];
        }>(`/api/gyms/${gymId}/configuration/membership-plans`);
        setPlans((res?.plans ?? []).filter((p) => p.status === 'active'));
      } catch {
        setPlans([]); // an empty picker beats blocking the invite
      }
    })();
  }, [visible, canPickPlan, gymId, token]);

  React.useEffect(() => {
    if (visible) {
      setPlanId('');
      setEmail(prefillEmail);
      setInviteLocale(userLocale);
      setCreatedInvite(null);
      setCopied(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, prefillEmail]);

  function handleClose() {
    setIsSending(false);
    onClose();
  }

  async function handleSend() {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;

    try {
      setIsSending(true);
      const client = createApiClient({ token });
      const body: CreateInviteDto = {
        inviteeEmail: trimmedEmail,
        locale: inviteLocale,
        ...(planId ? { membershipPlanId: planId } : {}),
      };
      const response = await client.post<InviteResponse>(
        `/api/gyms/${gymId}/invites`,
        body as unknown as Record<string, unknown>,
      );
      setCreatedInvite(response);
      const localInvite: LocalInvite = {
        token: response.inviteToken,
        inviteLink: response.inviteLink,
        inviteeEmail: response.inviteeEmail,
        expiresAt: response.expiresAt,
        createdAt: new Date().toISOString(),
        status: 'pending',
        membershipPlanName: plans.find((p) => p.id === planId)?.name ?? null,
      };
      onSuccess(localInvite);
    } catch (err) {
      const message = err instanceof Error ? err.message : t('owner.invites.failedSend');
      showError(t('owner.invites.errorTitle'), message);
    } finally {
      setIsSending(false);
    }
  }

  function handleCopyLink() {
    if (!createdInvite) return;
    Clipboard.setString(createdInvite.inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text size="lead" weight="bold">{t('owner.invites.create')}</Text>
            <TouchableOpacity style={styles.modalCloseBtn} onPress={handleClose} activeOpacity={0.7}>
              <Icon name="close" size={18} tone="muted" />
            </TouchableOpacity>
          </View>

          <View style={styles.modalDivider} />

          {/* Body */}
          <View style={styles.modalBody}>
            {/* Email field */}
            <View style={styles.fieldGroup}>
              <Text size="label" weight="semibold" tone="faint" upper>{t('owner.invites.emailAddress')}</Text>
              <TextInput
                testID="invite-email-input"
                style={styles.fieldInput}
                placeholder={t('owner.invites.emailPlaceholder')}
                placeholderTextColor={Ink.faint}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                value={email}
                onChangeText={setEmail}
                editable={!isSending && !createdInvite}
              />
            </View>

            {canPickPlan && createdInvite === null && (
              <SelectField
                testID="invite-plan-select"
                label={t('owner.invites.plan')}
                items={[
                  { id: '', label: t('owner.invites.noPlan'), testID: 'invite-plan-option-none' },
                  ...plans.map((p) => ({ id: p.id, label: p.name, testID: `invite-plan-option-${p.id}` })),
                ]}
                selectedId={planId}
                onSelect={setPlanId}
                // Earlier pickers stack above later ones so the open menu covers them.
                style={{ position: 'relative', zIndex: 2 }}
                fetchState={{ status: 'success', data: null }}
              />
            )}

            {createdInvite === null && (
              <SelectField
                testID="invite-language-select"
                label={t('profile.language')}
                items={(Object.keys(LOCALE_LABELS) as Locale[]).map((id) => ({
                  id,
                  label: LOCALE_LABELS[id],
                  testID: `invite-language-option-${id}`,
                }))}
                selectedId={inviteLocale}
                onSelect={(id) => setInviteLocale(id as Locale)}
                style={{ position: 'relative', zIndex: 1 }}
                fetchState={{ status: 'success', data: null }}
              />
            )}

            {/* Success state */}
            {createdInvite !== null && (
              <View style={styles.successBox}>
                {/*
                  Quiet meta text, never a green banner: DESIGN.md has no
                  success role. A failure uses strong ink rather than
                  Status.danger — danger is destructive-only (Two Reds Rule).
                */}
                {createdInvite.delivery === 'sent' ? (
                  <>
                    <Text size="meta" tone="muted">
                      {t('owner.invites.emailed', { email: createdInvite.inviteeEmail })}
                    </Text>
                    <Text size="meta" tone="muted">
                      {t('owner.invites.expiresIn7')}
                    </Text>
                  </>
                ) : (
                  <Text size="meta" weight="semibold" tone="strong">
                    {t('owner.invites.deliveryFailed')}
                  </Text>
                )}
                <View style={styles.linkRow}>
                  <View style={styles.linkTextBox}>
                    <Text testID="invite-link-text" size="meta" tone="muted" numberOfLines={1}>
                      {createdInvite.inviteLink}
                    </Text>
                  </View>
                  <TouchableOpacity style={styles.copyBtn} onPress={handleCopyLink} activeOpacity={0.7}>
                    <Text size="meta" weight="semibold">{copied ? t('owner.invites.copied') : t('owner.invites.copy')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>

          {/* Footer */}
          <View style={styles.modalFooter}>
            <View style={styles.modalActionBtn}>
              {/*
                "Cancel" once the invite exists would be a lie — it is created
                and already emailed, and this button undoes nothing. It becomes
                the acknowledgement instead, as on the Coaches screen.
              */}
              <Button
                label={createdInvite === null ? t('common.cancel') : t('owner.common.done')}
                variant="quiet"
                onPress={handleClose}
                disabled={isSending}
              />
            </View>
            {createdInvite === null && (
              <View style={styles.modalActionBtn}>
                <Button
                  testID="invite-send-btn"
                  label={t('owner.invites.send')}
                  variant="primary"
                  onPress={handleSend}
                  loading={isSending}
                />
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
