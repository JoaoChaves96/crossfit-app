import React from 'react';
import { fireEvent, screen } from '@testing-library/react-native';
import { setActiveLocale } from '@/i18n';
import { renderWithLocale } from '@/test-utils/renderWithLocale';
import { SelectField, Avatar } from '@/components/cleanink';
import NotFoundScreen from '@/app/+not-found';
import { formatDate } from '@/utils/format-date';

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ replace: jest.fn() }),
}));

afterEach(() => setActiveLocale('en'));

describe('shared leftovers in pt-PT', () => {
  it('SelectField loading text and select prompt are Portuguese', () => {
    renderWithLocale(
      <SelectField label="Idioma" items={[]} selectedId="" onSelect={jest.fn()} fetchState={{ status: 'loading' }} />,
      'pt-PT',
    );
    expect(screen.getByText('A carregar…')).toBeTruthy();
  });

  it('SelectField empty menu and interpolated prompt are Portuguese', () => {
    renderWithLocale(
      <SelectField label="Idioma" items={[]} selectedId="" onSelect={jest.fn()} fetchState={{ status: 'success', data: null }} testID="sf" />,
      'pt-PT',
    );
    expect(screen.getByText('Selecionar Idioma')).toBeTruthy();
    fireEvent.press(screen.getByTestId('sf'));
    expect(screen.getByText('Sem opções disponíveis')).toBeTruthy();
  });

  it('SelectField keeps English text in English', () => {
    renderWithLocale(
      <SelectField label="Language" items={[]} selectedId="" onSelect={jest.fn()} fetchState={{ status: 'success', data: null }} testID="sf" />,
      'en',
    );
    expect(screen.getByText('Select Language')).toBeTruthy();
  });

  it('Avatar photo label interpolates the name', () => {
    renderWithLocale(<Avatar name="Ana" url="https://img.example.test/a.jpg" />, 'pt-PT');
    expect(screen.getByLabelText('Foto de Ana')).toBeTruthy();
  });

  it('not-found screen is Portuguese', () => {
    renderWithLocale(<NotFoundScreen />, 'pt-PT');
    expect(screen.getByText('Página não encontrada')).toBeTruthy();
    expect(screen.getByText('Ir para o início')).toBeTruthy();
  });
});

describe('formatDate invalid input', () => {
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' };
  it('returns "Invalid Date" for an unparseable string', () => {
    expect(formatDate('not a date', opts, 'en-GB')).toBe('Invalid Date');
  });
  it('returns "Invalid Date" for new Date(NaN)', () => {
    expect(formatDate(new Date(NaN), opts, 'en-GB')).toBe('Invalid Date');
  });
});
