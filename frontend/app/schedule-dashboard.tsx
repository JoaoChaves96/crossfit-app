import { Redirect } from 'expo-router';

// The owner dashboard was folded into the Schedule tab; old links land there.
export default function ScheduleDashboardRedirect() {
  return <Redirect href={'/(tabs)/schedule' as never} />;
}
