import { useContext } from 'react';
import { LocaleContext, type LocaleContextType } from '@/context/LocaleContext';

export function useLocale(): LocaleContextType {
  return useContext(LocaleContext);
}
