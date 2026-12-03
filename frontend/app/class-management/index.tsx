import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useGym } from '@/hooks/useGym';
import { useKeyboardAwareScroll } from '@/hooks/useKeyboardAwareScroll';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useSafeAreaTop } from '@/components/SafeScreen';
import { Text, Icon } from '@/components/cleanink';
import { OwnerNavDrawer } from '@/components/OwnerNavDrawer';
import { Ink, Space } from '@/constants/design';
import { createApiClient } from '@/utils/api-client';
import { components } from '@/types/api.gen';
import { styles } from '@/components/class-management/class-management.styles';
import { ClassManagementSidebar } from '@/components/class-management/ClassManagementSidebar';
import { ClassHeader, ClassTitleRow, MobileClassInfoCard, ClassActions } from '@/components/class-management/ClassHeader';
import { BookingsPanel } from '@/components/class-management/BookingsPanel';
import { ResultsPanel } from '@/components/class-management/ResultsPanel';
import { ProgrammingPanel } from '@/components/class-management/ProgrammingPanel';
import { useClassTransition } from '@/components/class-management/useClassTransition';

type ClassDetail = components['schemas']['ClassScheduleItemDto'];
type ClassBookingItem = components['schemas']['ClassBookingItemDto'];
type GetClassBookingsResponse = components['schemas']['GetClassBookingsResponseDto'];
type ClassResultItem = components['schemas']['ClassResultItemDto'];
type GetClassResultsResponse = components['schemas']['GetClassResultsResponseDto'];

type MobileTab = 'info' | 'bookings' | 'results' | 'programming';

const MOBILE_TABS: { key: MobileTab; labelKey: string }[] = [
  { key: 'info', labelKey: 'classes.management.tabInfo' },
  { key: 'bookings', labelKey: 'nav.tabBookings' },
  { key: 'results', labelKey: 'classes.results.title' },
  { key: 'programming', labelKey: 'classes.label.programming' },
];

export default function ClassManagement() {
  const { t } = useTranslation();
  const router = useRouter();
  const { token, user } = useAuth();
  const { currentGymId } = useGym();
  const { isMobile } = useResponsiveLayout();
  const safeTop = useSafeAreaTop();
  const { classId } = useLocalSearchParams<{ classId: string }>();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('info');

  // The programming input on the Programming tab sits low on the page, so it
  // needs the focused field scrolled clear of the keyboard (mobile only).
  const kb = useKeyboardAwareScroll();

  const [classDetail, setClassDetail] = useState<ClassDetail | null>(null);
  const [allBookings, setAllBookings] = useState<ClassBookingItem[]>([]);
  const [results, setResults] = useState<ClassResultItem[]>([]);
  const [isLoadingClass, setIsLoadingClass] = useState(false);
  const [isLoadingBookings, setIsLoadingBookings] = useState(false);
  const [isLoadingResults, setIsLoadingResults] = useState(false);
  const [classError, setClassError] = useState<string | null>(null);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const [resultsError, setResultsError] = useState<string | null>(null);

  const fetchClassDetail = useCallback(async () => {
    if (!token || !currentGymId || !classId) return;
    setIsLoadingClass(true);
    setClassError(null);
    try {
      const client = createApiClient({ token });
      const data = await client.get<ClassDetail>(
        `/api/gyms/${currentGymId}/classes/${classId}`
      );
      setClassDetail(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('classes.management.failedLoadClass');
      setClassError(msg);
    } finally {
      setIsLoadingClass(false);
    }
  }, [token, currentGymId, classId, t]);

  const fetchBookings = useCallback(async () => {
    if (!token || !currentGymId || !classId) return;
    setIsLoadingBookings(true);
    setBookingsError(null);
    try {
      const client = createApiClient({ token });
      const data = await client.get<GetClassBookingsResponse>(
        `/api/gyms/${currentGymId}/classes/${classId}/bookings`
      );
      setAllBookings(data.bookings ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('classes.management.failedLoadBookings');
      setBookingsError(msg);
    } finally {
      setIsLoadingBookings(false);
    }
  }, [token, currentGymId, classId, t]);

  const fetchResults = useCallback(async () => {
    if (!token || !currentGymId || !classId) return;
    setIsLoadingResults(true);
    setResultsError(null);
    try {
      const client = createApiClient({ token });
      const data = await client.get<GetClassResultsResponse>(
        `/api/gyms/${currentGymId}/classes/${classId}/results`
      );
      setResults(data.results ?? []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('classes.management.failedLoadResults');
      setResultsError(msg);
    } finally {
      setIsLoadingResults(false);
    }
  }, [token, currentGymId, classId, t]);

  useEffect(() => {
    fetchClassDetail();
    fetchBookings();
    fetchResults();
  }, [fetchClassDetail, fetchBookings, fetchResults]);

  const { isTransitioning, handleTransition } = useClassTransition({
    state: classDetail?.state ?? null,
    token,
    currentGymId,
    classId,
    onTransitionSuccess: fetchClassDetail,
  });

  const bookedList = allBookings.filter((b) => b.status === 'booked');
  const waitlistedList = allBookings.filter((b) => b.status === 'waitlisted');

  const handleNavigate = useCallback(
    (key: string) => {
      setDrawerOpen(false);
      if (key === 'schedule') router.push('/schedule-dashboard' as never);
      if (key === 'coaches') router.push('/coaches' as never);
      if (key === 'classes') router.push('/schedule-dashboard' as never);
      if (key === 'members') router.push('/members' as never);
      if (key === 'settings') router.push('/gym-settings' as never);
    },
    [router]
  );

  const handleMarkAttendance = useCallback(() => {
    if (!classId || !currentGymId) return;
    router.push(`/coach-mark-attendance?classId=${classId}&gymId=${currentGymId}` as never);
  }, [router, classId, currentGymId]);

  const handleEditClass = useCallback(() => {
    if (!classId || !currentGymId) return;
    router.push(`/edit-class?classId=${classId}&gymId=${currentGymId}` as never);
  }, [router, classId, currentGymId]);

  // Owner screen (owner sidebar, lifecycle and results controls). A coach who lands
  // here by URL gets their own class page instead.
  if (user?.role === 'coach') {
    return <Redirect href={{ pathname: '/coach-class-details', params: { classId } }} />;
  }

  return (
    <View style={styles.root}>
      {!isMobile && <ClassManagementSidebar onNavigate={handleNavigate} />}

      {/* Mobile drawer */}
      {isMobile && (
        <OwnerNavDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)}>
          <ClassManagementSidebar onNavigate={handleNavigate} />
        </OwnerNavDrawer>
      )}

      <ScrollView
        ref={kb.scrollRef}
        style={styles.mainScroll}
        contentContainerStyle={[styles.mainContent, isMobile && styles.mainContentMobile, isMobile && { paddingTop: safeTop + Space.base }, kb.contentInsetStyle]}
        showsVerticalScrollIndicator={false}
        {...kb.scrollViewProps}>

        {isMobile ? (
          <View style={styles.topBar}>
            <TouchableOpacity
              testID="class-management-back-btn"
              style={styles.backBtn}
              onPress={() => router.back()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="back" size={24} tone={Ink.strong} />
            </TouchableOpacity>
            <TouchableOpacity
              testID="hamburger-btn"
              style={styles.hamburgerBtn}
              onPress={() => setDrawerOpen(true)}>
              <Icon name="menu" size={24} tone="strong" />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            testID="class-management-back-btn"
            style={styles.backBtn}
            onPress={() => router.back()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="back" size={24} tone={Ink.strong} />
          </TouchableOpacity>
        )}

        {isLoadingClass ? (
          <View style={styles.centeredFeedback}>
            <ActivityIndicator size="large" color={Ink.strong} />
          </View>
        ) : classError ? (
          <View style={styles.centeredFeedback}>
            <Text size="body" tone={Ink.strong} style={styles.errorText}>{classError}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={fetchClassDetail}>
              <Text size="body" weight="medium">{t('common.retry')}</Text>
            </TouchableOpacity>
          </View>
        ) : classDetail ? (
          <>
            {isMobile ? (
              <ClassTitleRow
                classDetail={classDetail}
                isTransitioning={isTransitioning}
                onTransition={handleTransition}
              />
            ) : (
              <ClassHeader
                classDetail={classDetail}
                isTransitioning={isTransitioning}
                onTransition={handleTransition}
                onMarkAttendance={handleMarkAttendance}
                onEditClass={handleEditClass}
              />
            )}

            {isLoadingBookings || isLoadingResults ? (
              <View style={styles.centeredFeedback}>
                <ActivityIndicator size="small" color={Ink.muted} />
              </View>
            ) : bookingsError || resultsError ? (
              <View style={styles.centeredFeedback}>
                {bookingsError ? (
                  <>
                    <Text size="body" tone={Ink.strong} style={styles.errorText}>{bookingsError}</Text>
                    <TouchableOpacity style={styles.retryBtn} onPress={fetchBookings}>
                      <Text size="body" weight="medium">{t('common.retry')}</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
                {resultsError ? (
                  <>
                    <Text size="body" tone={Ink.strong} style={styles.errorText}>{resultsError}</Text>
                    <TouchableOpacity style={styles.retryBtn} onPress={fetchResults}>
                      <Text size="body" weight="medium">{t('common.retry')}</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
            ) : isMobile ? (
              /* Mobile: Info | Bookings | Results | Programming */
              <View style={styles.mobileTabsContainer}>
                <View style={styles.mobileTabBar}>
                  {MOBILE_TABS.map((tab) => {
                    const isActive = mobileTab === tab.key;
                    return (
                      <TouchableOpacity
                        key={tab.key}
                        testID={`class-management-tab-${tab.key}`}
                        style={[styles.mobileTab, isActive && styles.mobileTabActive]}
                        onPress={() => setMobileTab(tab.key)}>
                        <Text
                          size="meta"
                          weight={isActive ? 'semibold' : 'regular'}
                          tone={isActive ? 'strong' : 'muted'}>
                          {t(tab.labelKey)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {mobileTab === 'info' ? (
                  <View>
                    <MobileClassInfoCard classDetail={classDetail} />
                    <ClassActions
                      onMarkAttendance={handleMarkAttendance}
                      onEditClass={handleEditClass}
                      isMobile
                    />
                  </View>
                ) : mobileTab === 'bookings' ? (
                  <BookingsPanel bookedList={bookedList} waitlistedList={waitlistedList} />
                ) : mobileTab === 'results' ? (
                  <ResultsPanel results={results} />
                ) : (
                  <ProgrammingPanel
                    token={token}
                    currentGymId={currentGymId}
                    classId={classId}
                    classState={classDetail.state}
                    onInputFocus={kb.onInputFocus}
                    onInputBlur={kb.onInputBlur}
                    onInputGrow={kb.scrollFocusedIntoView}
                    keepVisibleRef={kb.keepVisibleRef}
                  />
                )}
              </View>
            ) : (
              <>
                <View style={styles.listsRow}>
                  <BookingsPanel bookedList={bookedList} waitlistedList={waitlistedList} />
                  <ResultsPanel results={results} />
                </View>
                <ProgrammingPanel
                  token={token}
                  currentGymId={currentGymId}
                  classId={classId}
                  classState={classDetail.state}
                  onInputFocus={kb.onInputFocus}
                  onInputBlur={kb.onInputBlur}
                  onInputGrow={kb.scrollFocusedIntoView}
                  keepVisibleRef={kb.keepVisibleRef}
                />
              </>
            )}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
