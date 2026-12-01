import { ShopView } from "@/store/views/pages";

type Props = { params: Promise<{ category: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { category } = await params;
  return <ShopView lang={"ar"} category={category} searchParams={await searchParams} />;
}
