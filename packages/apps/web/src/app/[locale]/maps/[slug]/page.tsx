import { MapDetailClient } from "@/components/map/map-detail-client";

type MapPageProps = Readonly<{
  params: Promise<{ slug: string }>;
}>;

export default async function MapPage({ params }: MapPageProps) {
  const { slug } = await params;
  return <MapDetailClient key={slug} slug={slug} />;
}
