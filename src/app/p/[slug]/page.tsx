import { PlaceDetail } from "@/components/PlaceDetail";
import slugs from "../../../../public/data/static-slugs.json";
import { DEFAULT_PROFILE_ID } from "@/lib/profiles";

type Params = { slug: string };

export function generateStaticParams() {
  return (slugs as string[]).map((slug) => ({ slug }));
}

export default async function PlacePage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  return <PlaceDetail slug={slug} initialProfileId={DEFAULT_PROFILE_ID} />;
}
