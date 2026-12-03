import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import i18n, { setActiveLocale } from '@/i18n';
import { renderWithLocale } from '@/test-utils/renderWithLocale';
import { useTranslation } from 'react-i18next';

afterEach(() => setActiveLocale('en'));

function Probe() {
  const { t } = useTranslation();
  return <Text>{t('common.save')}</Text>;
}

it('renders in the requested locale', () => {
  const { getByText } = renderWithLocale(<Probe />, 'pt-PT');
  expect(getByText('Guardar')).toBeTruthy();
});

it('renders English by default', () => {
  expect(render(<Probe />).getByText('Save')).toBeTruthy();
});

it('falls back to English, never the key, when pt-PT lacks a key', async () => {
  await setActiveLocale('pt-PT');
  const bundle = i18n.getResourceBundle('pt-PT', 'translation');
  const saved = bundle.common.save;
  delete bundle.common.save;
  try {
    expect(i18n.t('common.save')).toBe('Save');
  } finally {
    bundle.common.save = saved;
  }
});

it('renders user-authored values literally', () => {
  expect(i18n.t('common.save', { name: 'x' })).toBe('Save');
  i18n.addResource('en', 'translation', 'x', 'Hi {{name}}');
  expect(i18n.t('x', { name: '$t(common.save) {{y}} <b>' })).toBe('Hi $t(common.save) {{y}} <b>');
});
