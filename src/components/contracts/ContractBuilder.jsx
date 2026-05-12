import { useEffect, useMemo, useRef, useState } from "react";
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
  const userTouchedRef = useRef(false);
  const autoLoadedTypeRef = useRef("");
  const { items, currentTypeItems, loading, saving, error, saveClause, deleteClause } =
    useContractClauseLibrary(documentType);

  const numberedArticles = useMemo(
    () => renumberContractArticles(articles?.length ? articles : [createEmptyContractArticle()]),
    [articles],
  );

  const commit = (nextArticles) => {
    userTouchedRef.current = true;
    setArticles(renumberContractArticles(nextArticles));
  };

  useEffect(() => {
    if (loading || autoLoadedTypeRef.current === documentType || currentTypeItems.length === 0) {
      return;
    }
    if (userTouchedRef.current) return;

    autoLoadedTypeRef.current = documentType;
    setArticles(
      renumberContractArticles(
        currentTypeItems.map((item) => ({
          ...cloneContractArticle(item),
          sourceLibraryId: item.id,
        })),
      ),
    );
  }, [currentTypeItems, documentType, loading, setArticles]);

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
    const saved = await saveClause({
      id: article.sourceLibraryId || null,
      title: libraryArticle.title,
      category: title || "ზოგადი",
      clauses: libraryArticle.clauses,
    });
    if (saved?.id && article.sourceLibraryId !== saved.id) {
      const nextArticles = numberedArticles.map((current) =>
        current.id === article.id ? { ...current, sourceLibraryId: saved.id } : current,
      );
      setArticles(nextArticles);
    }
  };

  const insertSavedArticle = (item) => {
    commit([
      ...numberedArticles,
      {
        ...cloneContractArticle({
          title: item.title,
          clauses: item.clauses,
        }),
        sourceLibraryId: item.id,
      },
    ]);
    setLibraryOpen(false);
  };

  const editSavedArticle = (item) => {
    commit([
      {
        ...cloneContractArticle({
          title: item.title,
          clauses: item.clauses,
        }),
        sourceLibraryId: item.id,
      },
    ]);
    setLibraryOpen(false);
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h4 className="text-sm font-bold">{title}</h4>
          {loading && <p className="text-xs text-muted-foreground mt-1">მუხლების ბიბლიოთეკა იტვირთება...</p>}
          {error && <p className="text-xs text-amber-300 mt-1">{error}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SavedClausePicker onOpen={() => setLibraryOpen(true)} />
          <button
            type="button"
            onClick={addArticle}
            disabled={saving}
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
        onEdit={editSavedArticle}
        onDelete={deleteClause}
        onClose={() => setLibraryOpen(false)}
      />
    </div>
  );
}
