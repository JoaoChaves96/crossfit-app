import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { createApiClient } from '@/utils/api-client';
import { components } from '@/types/api.gen';
import { Ink, Space, Status } from '@/constants/design';
import { Avatar, Icon, Text } from '@/components/cleanink';
import { SafeScreen } from '@/components/SafeScreen';
import { DesktopNav } from '@/components/AppSidebar';
import { DesktopTopNav } from '@/components/DesktopTopNav';
import { MobileHeader } from '@/components/MobileHeader';
import { MobileTabBar } from '@/components/MobileTabBar';
import { styles } from '@/screen-styles/find-box.styles';

type GymSearchResult = components['schemas']['GymSearchResultDto'];

const MIN_LETTERS = 2;
const DEBOUNCE_MS = 300;

export default function FindBoxScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token, user } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();

  const [text, setText] = useState('');
  const [results, setResults] = useState<GymSearchResult[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Only the reply to the latest request may render.
  const latest = useRef(0);

  useEffect(() => {
    const q = text.trim();
    latest.current += 1;
    const mine = latest.current;
    if (q.length < MIN_LETTERS) {
      setResults(null);
      setFailed(false);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const client = createApiClient({ token });
        const found = await client.get<GymSearchResult[]>(
          `/api/gyms/search?q=${encodeURIComponent(q)}`,
        );
        if (latest.current !== mine) return;
        setFailed(false);
        setResults(found);
      } catch {
        if (latest.current !== mine) return;
        setResults(null);
        setFailed(true);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, token]);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/' as never);
  }

  const title = t('findBox.title');

  const search = (
    <>
      <TextInput
        testID="find-box-input"
        accessibilityLabel={t('findBox.searchPlaceholder')}
        style={styles.input}
        placeholder={t('findBox.searchPlaceholder')}
        placeholderTextColor={Ink.faint}
        value={text}
        onChangeText={setText}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={100}
      />

      {failed ? (
        <Text size="body" tone={Status.danger}>
          {t('findBox.failed')}
        </Text>
      ) : results === null ? (
        <Text size="meta" tone="muted">
          {t('findBox.hint')}
        </Text>
      ) : results.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIconCircle}>
            <Icon name="place" size={26} tone={Ink.faint} />
          </View>
          <Text size="body" tone="muted" style={styles.emptyText}>
            {t('findBox.empty')}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {results.map((gym, i) => (
            <View
              key={gym.id}
              style={[styles.row, i > 0 && styles.rowDivider]}
              testID="find-box-result"
            >
              <Avatar name={gym.name} url={gym.logoUrl} size={40} />
              <View style={styles.rowText}>
                <Text size="body" weight="semibold" tone="strong">
                  {gym.name}
                </Text>
                <Text size="meta" tone="muted">
                  {gym.location}
                </Text>
                {gym.description ? (
                  <Text size="meta" tone="muted" numberOfLines={2}>
                    {gym.description}
                  </Text>
                ) : null}
                <Text size="meta" tone="faint" style={styles.rowAsk}>
                  {t('findBox.askToBeAdded')}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </>
  );

  // No gym, so no navigation to show: the plain header with the standard back icon.
  if (!currentGymId) {
    return (
      <View style={styles.screen}>
        <SafeScreen style={styles.plainHeader} extraTopPadding={Space.md}>
          <TouchableOpacity
            testID="find-box-back-btn"
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={goBack}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Icon name="back" size={24} tone={Ink.strong} />
          </TouchableOpacity>
          <Text size="screen" weight="bold" tracking="tight">
            {title}
          </Text>
        </SafeScreen>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {search}
        </ScrollView>
      </View>
    );
  }

  const isStaff = user?.role === 'owner' || user?.role === 'coach';

  // An athlete on desktop navigates by the top bar, like the tab screens.
  if (!isMobile && !isStaff) {
    return (
      <View style={styles.screen}>
        <DesktopTopNav />
        <ScrollView
          contentContainerStyle={styles.athleteArea}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.athleteColumn}>
            <Text size="screen" weight="bold" tracking="tight">
              {title}
            </Text>
            <View style={styles.athleteSearch}>{search}</View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // Owner and coach on desktop (the left rail), and every role on mobile.
  return (
    <View style={[styles.root, isMobile && styles.rootMobile]}>
      {!isMobile && <DesktopNav activeItem="find-box" />}
      {isMobile && <MobileHeader activeItem="find-box" title={title} />}
      <View style={[styles.main, isMobile && styles.mainMobile]}>
        {!isMobile && (
          <SafeScreen style={styles.pageHeader} applyTopInset={false}>
            <Text size="screen" weight="bold">
              {title}
            </Text>
          </SafeScreen>
        )}
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {search}
        </ScrollView>
      </View>
      {isMobile && <MobileTabBar />}
    </View>
  );
}
