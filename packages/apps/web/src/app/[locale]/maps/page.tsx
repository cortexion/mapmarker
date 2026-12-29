import { redirect } from "next/navigation";

type MapsPageProps = Readonly<{
  params: Promise<{ locale: string }>;
}>;

export default async function MapsPage({ params }: MapsPageProps) {
  const { locale } = await params;
  redirect(`/${locale}`);
}
