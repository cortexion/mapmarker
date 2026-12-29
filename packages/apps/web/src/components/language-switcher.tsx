"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";

const locales = ["fi", "en"] as const;

export function LanguageSwitcher() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("LanguageSwitcher");

  return (
    <label className="language-control">
      <span className="sr-only">{t("label")}</span>
      <select
        className="language-select"
        onChange={(event) => {
          const targetLocale = locales.find(
            (supportedLocale) => supportedLocale === event.target.value,
          );
          if (targetLocale) {
            router.replace(pathname, { locale: targetLocale });
          }
        }}
        value={locale}
      >
        {locales.map((targetLocale) => (
          <option key={targetLocale} value={targetLocale}>
            {t(targetLocale)}
          </option>
        ))}
      </select>
    </label>
  );
}
