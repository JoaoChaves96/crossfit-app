import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { createApiClient } from '@/utils/api-client';
import { components } from '@/types/api.gen';
import { getPosition } from '@/utils/geolocation';
import { BoxMap, MAP_AVAILABLE, NearbyGym } from '@/components/find-box/BoxMap';
import { Ink, Space, Status } from '@/constants/design';
import { Avatar, Button, Icon, SegmentedToggle, Text } from '@/components/cleanink';
import { SafeScreen } from '@/components/SafeScreen';
import { DesktopNav } from '@/components/AppSidebar';
import { DesktopTopNav } from '@/components/DesktopTopNav';
import { MobileHeader } from '@/components/MobileHeader';
import { MobileTabBar } from '@/components/MobileTabBar';
import { styles } from '@/screen-styles/find-box.styles';

type GymSearchResult = components['schemas']['GymSearchResultDto'];

type ViewMode = 'list' | 'map';
type NearbyState =
  | { status: 'idle' }
  | { status: 'locating' }
  | { status: 'denied' | 'unavailable' | 'failed' }
  | {
      status: 'ready';
      origin: { latitude: number; longitude: number };
      boxes: NearbyGym[];
    };

const NEARBY_RADIUS_KM = 50;
const MIN_LETTERS = 2;
const DEBOUNCE_MS = 300;

function BoxRow({
  gym,
  distanceKm,
  selected,
  first,
}: {
  gym: GymSearchResult;
  distanceKm?: number;
  selected?: boolean;
  first: boolean;
}) {
  const { t } = useTranslation();
  return (
    <View
      style={[styles.row, !first && styles.rowDivider, selected && styles.rowSelected]}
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
      {distanceKm !== undefined ? (
        <Text size="meta" weight="medium" tone="muted" testID="find-box-distance">
          {t('findBox.nearby.distance', { km: distanceKm })}
        </Text>
      ) : null}
    </View>
  );
}

export default function FindBoxScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token, user } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();

  const [text, setText] = useState('');
  const [results, setResults] = useState<GymSearchResult[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [nearby, setNearby] = useState<NearbyState>({ status: 'idle' });
  const [view, setView] = useState<ViewMode>('list');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Only the reply to the latest request of each kind may render. A new request
  // of one kind also retires the other kind's in-flight reply.
  const latestText = useRef(0);
  const latestNearby = useRef(0);

  useEffect(() => {
    const q = text.trim();
    latestText.current += 1;
    const mine = latestText.current;
    if (q.length < MIN_LETTERS) {
      setResults(null);
      setFailed(false);
      return;
    }
    // Typing leaves nearby mode: one list on screen at a time.
    latestNearby.current += 1;
    setNearby({ status: 'idle' });
    const timer = setTimeout(async () => {
      try {
        const client = createApiClient({ token });
        const found = await client.get<GymSearchResult[]>(
          `/api/gyms/search?q=${encodeURIComponent(q)}`,
        );
        if (latestText.current !== mine) return;
        setFailed(false);
        setResults(found);
      } catch {
        if (latestText.current !== mine) return;
        setResults(null);
        setFailed(true);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, token]);

  async function useMyLocation() {
    latestText.current += 1;
    latestNearby.current += 1;
    const mine = latestNearby.current;
    setText('');
    setResults(null);
    setFailed(false);
    setSelectedId(null);
    setView('list');
    setNearby({ status: 'locating' });

    const position = await getPosition();
    if (latestNearby.current !== mine) return;
    if (!position.ok) {
      setNearby({ status: position.reason });
      return;
    }
    try {
      const client = createApiClient({ token });
      // A POST, so the position is in a body and not in a URL or an access log.
      const boxes = await client.post<NearbyGym[]>('/api/gyms/nearby', {
        latitude: position.latitude,
        longitude: position.longitude,
        radiusKm: NEARBY_RADIUS_KM,
      });
      if (latestNearby.current !== mine) return;
      setNearby({
        status: 'ready',
        origin: { latitude: position.latitude, longitude: position.longitude },
        boxes,
      });
    } catch {
      if (latestNearby.current !== mine) return;
      setNearby({ status: 'failed' });
    }
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/' as never);
  }

  const title = t('findBox.title');

  const nearbyBoxes = nearby.status === 'ready' ? nearby.boxes : [];
  const showMap = MAP_AVAILABLE && nearby.status === 'ready' && nearbyBoxes.length > 0;
  const selectedBox = nearbyBoxes.find((b) => b.id === selectedId) ?? null;

  const input = (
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
  );

  const locationRow = (
    <View style={styles.locationRow}>
      <Button
        testID="find-box-locate-btn"
        variant="quiet"
        icon="place"
        label={t('findBox.nearby.useMyLocation')}
        loading={nearby.status === 'locating'}
        onPress={useMyLocation}
      />
      {showMap ? (
        <View style={styles.viewToggle}>
          <SegmentedToggle<ViewMode>
            testIDPrefix="find-box-view"
            options={[
              { value: 'list', label: t('findBox.nearby.viewList') },
              { value: 'map', label: t('findBox.nearby.viewMap') },
            ]}
            value={view}
            onChange={setView}
          />
        </View>
      ) : null}
    </View>
  );

  const emptyState = (message: string) => (
    <View style={styles.empty}>
      <View style={styles.emptyIconCircle}>
        <Icon name="place" size={26} tone={Ink.faint} />
      </View>
      <Text size="body" tone="muted" style={styles.emptyText}>
        {message}
      </Text>
    </View>
  );

  let body: React.ReactNode;
  if (failed || nearby.status === 'failed') {
    body = (
      <Text size="body" tone={Status.danger}>
        {t('findBox.failed')}
      </Text>
    );
  } else if (nearby.status === 'denied' || nearby.status === 'unavailable') {
    body = (
      <Text size="meta" tone="muted" testID="find-box-location-problem">
        {t(
          nearby.status === 'denied'
            ? 'findBox.nearby.denied'
            : 'findBox.nearby.unavailable',
        )}
      </Text>
    );
  } else if (nearby.status === 'ready') {
    body =
      nearbyBoxes.length === 0 ? (
        emptyState(t('findBox.nearby.empty', { km: NEARBY_RADIUS_KM }))
      ) : (
        <>
          <Text size="meta" tone="muted">
            {t('findBox.nearby.heading')}
          </Text>
          {showMap && view === 'map' ? (
            <>
              <BoxMap
                boxes={nearbyBoxes}
                selectedId={selectedId}
                onSelect={setSelectedId}
                origin={nearby.origin}
                accessibilityLabel={t('findBox.nearby.mapLabel')}
              />
              {selectedBox ? (
                <View style={styles.list}>
                  <BoxRow gym={selectedBox} distanceKm={selectedBox.distanceKm} selected first />
                </View>
              ) : null}
            </>
          ) : (
            <View style={styles.list}>
              {nearbyBoxes.map((gym, i) => (
                <BoxRow key={gym.id} gym={gym} distanceKm={gym.distanceKm} first={i === 0} />
              ))}
            </View>
          )}
        </>
      );
  } else if (results === null) {
    body =
      nearby.status === 'locating' ? null : (
        <Text size="meta" tone="muted">
          {t('findBox.hint')}
        </Text>
      );
  } else if (results.length === 0) {
    body = emptyState(t('findBox.empty'));
  } else {
    body = (
      <View style={styles.list}>
        {results.map((gym, i) => (
          <BoxRow key={gym.id} gym={gym} first={i === 0} />
        ))}
      </View>
    );
  }

  const search = (
    <>
      {input}
      {locationRow}
      {body}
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
