import { useTranslations } from "next-intl";
import { MapCreationForm } from "@/components/map/map-creation-form";
import { MapLibrary } from "@/components/map/map-library";

export default function HomePage() {
  const t = useTranslations("HomePage");

  return (
    <main className="listing-page">
      <header className="listing-heading">
        <p className="listing-badge">{t("badge")}</p>
        <h1>{t("title")}</h1>
        <p>{t("intro")}</p>
      </header>
      <MapCreationForm />
      <MapLibrary />
    </main>
  );
}
