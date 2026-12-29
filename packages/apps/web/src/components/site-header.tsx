import { LanguageSwitcher } from "./language-switcher";

export function SiteHeader() {
  return (
    <header className="site-header mx-auto flex w-full max-w-[684px] items-center justify-end px-6">
      <div className="header-actions">
        <LanguageSwitcher />
      </div>
    </header>
  );
}
