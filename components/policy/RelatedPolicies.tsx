import { PolicyCard } from "@/components/policy/PolicyCard";
import type { PolicyV2 } from "@/lib/types-v2";

export function RelatedPolicies({ policies }: { policies: PolicyV2[] }) {
  if (policies.length === 0) return null;

  return (
    <section className="border-t border-line pt-6">
      <h2 className="text-lg font-extrabold text-ink">同国相关指南</h2>
      <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {policies.map((policy) => (
          <PolicyCard key={policy.id} policy={policy} />
        ))}
      </div>
    </section>
  );
}
