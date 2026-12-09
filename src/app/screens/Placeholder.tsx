import { useTranslation } from 'react-i18next';

/** Henüz yapılmamış bölümler için dürüst boş durum: neyin hangi fazda geleceğini söyler. */
export function Placeholder({ section }: { section: 'squad' | 'competition' | 'transfers' }) {
  const { t } = useTranslation();
  return (
    <div className="flex h-full flex-col items-center justify-center px-8 text-center">
      <h2 className="text-lg font-semibold">{t(`tabs.${section}`)}</h2>
      <p className="mt-1 text-sm text-accent">{t('placeholder.title')}</p>
      <p className="mt-3 text-sm text-muted">{t(`placeholder.${section}`)}</p>
    </div>
  );
}
