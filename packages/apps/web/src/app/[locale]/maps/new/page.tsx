import { redirect } from "next/navigation";

type NewMapPageProps = Readonly<{
  params: Promise<{ locale: string }>;
}>;

export default async function NewMapPage({ params }: NewMapPageProps) {
  const { locale } = await params;
  redirect(`/${locale}`);
}
