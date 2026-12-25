import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PolicyDetail } from "@/components/policy/PolicyDetail";
import { RelatedPolicies } from "@/components/policy/RelatedPolicies";
import { getCountryMeta } from "@/lib/constants";
import { getPolicyBySlugData, getRelatedPoliciesData } from "@/lib/data-v2";

export const revalidate = 1800;

interface PolicyDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PolicyDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const policy = await getPolicyBySlugData(slug);

  if (!policy) {
    return { title: "政策未找到" };
  }

  const country = getCountryMeta(policy.countryCode);
  return {
    title: `${country.name} · ${policy.titleZh}`,
    description: policy.summaryZh,
    openGraph: {
      title: `${country.flag} ${country.name} · ${policy.titleZh}`,
      description: policy.summaryZh
    }
  };
}

export default async function PolicyDetailPage({ params }: PolicyDetailPageProps) {
  const { slug } = await params;
  const policy = await getPolicyBySlugData(slug);

  if (!policy) {
    notFound();
  }

  const related = await getRelatedPoliciesData(policy, 3);

  return (
    <>
      <PolicyDetail policy={policy} />
      {related.length > 0 ? (
        <div className="mx-auto max-w-4xl px-4 pb-8 sm:px-5">
          <RelatedPolicies policies={related} />
        </div>
      ) : null}
    </>
  );
}
