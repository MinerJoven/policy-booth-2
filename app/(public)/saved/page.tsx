import type { Metadata } from "next";
import { SavedListClient } from "@/components/saved/SavedListClient";

export const metadata: Metadata = {
  title: "我的办事清单",
  description: "查看已收藏的欧洲政策、材料准备勾选进度与个人办理备注。"
};

export default function SavedPage() {
  return (
    <section className="mx-auto max-w-4xl px-4 py-5 sm:px-5 sm:py-7">
      <SavedListClient />
    </section>
  );
}
