import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useContractClauseLibrary } from "../../hooks/useContractClauseLibrary";
import {
  articlesForLibrary,
  cloneContractArticle,
  createEmptyContractArticle,
  renumberContractArticles,
} from "../../utils/contractArticles";
import ContractArticleEditor from "./ContractArticleEditor";
import ContractClauseLibraryModal from "./ContractClauseLibraryModal";
import SavedClausePicker from "./SavedClausePicker";

export default function ContractBuilder({ title, documentType, articles, setArticles }) {
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [showAllTypes, setShowAllTypes] = useState(false);
  const [search, setSearch] = useState("");
  const { items, loading, error, saveClause, deleteClause } =
    useContractClauseLibrary(documentType);

  const numberedArticles = useMemo(
    () => renumberContractArticles(articles?.length ? articles : [createEmptyContractArticle()]),
    [articles],
  );

  const commit = (nextArticles) => {
    setArticles(renumberContractArticles(nextArticles));
  };

  const addArticle = () => {
    commit([...numberedArticles, createEmptyContractArticle()]);
  };

  const updateArticle = (index, patch) => {
    const nextArticles = [...numberedArticles];
    nextArticles[index] = { ...nextArticles[index], ...patch };
    commit(nextArticles);
  };

  const removeArticle = (index) => {
    const nextArticles = numberedArticles.filter((_, currentIndex) => currentIndex !== index);
    commit(nextArticles.length ? nextArticles : [createEmptyContractArticle()]);
  };

  const moveArticle = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= numberedArticles.length) return;

    const nextArticles = [...numberedArticles];
    const [article] = nextArticles.splice(index, 1);
    nextArticles.splice(targetIndex, 0, article);
    commit(nextArticles);
  };

  const saveArticleToLibrary = async (article) => {
    const libraryArticle = articlesForLibrary(article);
    await saveClause({
      title: libraryArticle.title,
      category: title || "ზოგადი",
      clauses: libraryArticle.clauses,
    });
  };

  const insertSavedArticle = (item) => {
    commit([
      ...numberedArticles,
      cloneContractArticle({
        title: item.title,
        clauses: item.clauses,
      }),
    ]);
    setLibraryOpen(false);
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h4 className="text-sm font-bold">{title}</h4>
        <div className="flex flex-wrap items-center gap-2">
          <SavedClausePicker onOpen={() => setLibraryOpen(true)} />
          <button
            type="button"
            onClick={addArticle}
            className="text-xs text-primary hover:text-purple-300 flex items-center gap-1 px-2 py-1"
          >
            <Plus size={12} /> მუხლის დამატება
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {numberedArticles.map((article, index) => (
          <ContractArticleEditor
            key={article.id}
            article={article}
            articleIndex={index}
            isFirst={index === 0}
            isLast={index === numberedArticles.length - 1}
            onUpdate={(patch) => updateArticle(index, patch)}
            onRemove={() => removeArticle(index)}
            onMove={(direction) => moveArticle(index, direction)}
            onSave={() => saveArticleToLibrary(article)}
          />
        ))}
      </div>

      <ContractClauseLibraryModal
        isOpen={libraryOpen}
        items={items}
        documentType={documentType}
        showAllTypes={showAllTypes}
        setShowAllTypes={setShowAllTypes}
        search={search}
        setSearch={setSearch}
        loading={loading}
        error={error}
        onInsert={insertSavedArticle}
        onDelete={deleteClause}
        onClose={() => setLibraryOpen(false)}
      />
    </div>
  );
}
