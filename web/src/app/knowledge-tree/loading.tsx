import { KnowledgeTree } from "@/components/KnowledgeTree";

export default function KnowledgeTreeLoading() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="display-heading text-3xl opacity-50">Knowledge Tree</h1>
      <KnowledgeTree skillProfile={null} />
    </div>
  );
}
