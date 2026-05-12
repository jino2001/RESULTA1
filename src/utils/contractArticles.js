const makeId = () =>
  `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

export const CONTRACT_LIBRARY_TYPES = [
  "rental_contract",
  "rental_car_contract",
  "lease_contract",
  "generic",
];

export const CONTRACT_TYPE_LABELS = {
  rental_contract: "ბინის ქირავნობა",
  rental_car_contract: "მანქანის ქირავნობა",
  lease_contract: "იჯარა",
  generic: "ზოგადი",
};

export const DOC_TYPE_TO_CONTRACT_LIBRARY_TYPE = {
  rental: "rental_contract",
  rentalCar: "rental_car_contract",
  lease: "lease_contract",
};

export const createEmptyContractArticle = () => ({
  id: makeId(),
  title: "",
  content: "",
  clauses: [{ id: makeId(), title: "1.1", text: "", content: "", order: 1 }],
  order: 1,
});

export const cloneContractArticle = (article) => ({
  id: makeId(),
  title: article?.title || "",
  content: article?.content || "",
  clauses: (article?.clauses || article?.subclauses || article?.subClauses || []).map(
    (clause, index) => ({
      id: makeId(),
      title: clause?.title || `${index + 1}`,
      text: clause?.text || clause?.content || "",
      content: clause?.content || clause?.text || "",
      order: index + 1,
    }),
  ),
  sourceLibraryId: article?.sourceLibraryId || null,
  order: 1,
});

export const renumberContractArticles = (articles = []) =>
  (articles || []).map((article, articleIndex) => ({
    id: article?.id || makeId(),
    title: article?.title || "",
    content: article?.content || "",
    clauses: (article?.clauses || article?.subclauses || article?.subClauses || []).map(
      (clause, clauseIndex) => ({
        id: clause?.id || makeId(),
        title: clause?.title || `${articleIndex + 1}.${clauseIndex + 1}`,
        text: clause?.text || clause?.content || "",
        content: clause?.content || clause?.text || "",
        order: clauseIndex + 1,
      }),
    ),
    sourceLibraryId: article?.sourceLibraryId || null,
    order: articleIndex + 1,
  }));

export const normalizeContractArticles = (articles = []) =>
  renumberContractArticles(
    (articles || [])
      .map((article) => {
        const content = String(article?.content ?? "").trim();
        const clauses = (article?.clauses || article?.subclauses || article?.subClauses || [])
          .map((clause) => {
            const text = String(clause?.text ?? clause?.content ?? "").trim();
            return {
              id: clause?.id || makeId(),
              title: String(clause?.title ?? "").trim(),
              text,
              content: text,
            };
          })
          .filter((clause) => clause.text.length > 0);

        return {
          id: article?.id || makeId(),
          title: String(article?.title ?? "").trim(),
          content,
          clauses:
            clauses.length > 0 || !content
              ? clauses
              : [{ id: makeId(), title: "1.1", text: content, content }],
        };
      })
      .filter((article) => article.title.length > 0 || article.content.length > 0 || article.clauses.length > 0),
  );

export const toLibraryClauses = (articles = []) =>
  normalizeContractArticles(articles).map((article, articleIndex) => ({
    id: article.id,
    title: article.title,
    content: article.content || "",
    order: articleIndex + 1,
    subclauses: article.clauses.map((clause, clauseIndex) => ({
      id: clause.id,
      title: clause.title || `${articleIndex + 1}.${clauseIndex + 1}`,
      content: clause.text || clause.content || "",
      order: clauseIndex + 1,
    })),
  }));

export const toPdfContractArticles = (articles = []) =>
  normalizeContractArticles(articles).map((article) => ({
    ...article,
    subClauses: article.clauses.map((clause) => ({
      ...clause,
      content: clause.text || clause.content,
    })),
  }));
