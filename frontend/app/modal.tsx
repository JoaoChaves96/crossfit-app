import { Link, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { styles } from '@/screen-styles/modal.styles';

export default function ModalScreen() {
  const { t } = useTranslation();
  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: t('ui.modal.screenTitle') }} />
      <ThemedText type="title">{t('ui.modal.title')}</ThemedText>
      <Link href="/(tabs)/schedule" dismissTo style={styles.link}>
        <ThemedText type="link">{t('ui.modal.home')}</ThemedText>
      </Link>
    </ThemedView>
  );
}
