const makeId = () =>
  `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

export const CONTRACT_LIBRARY_TYPES = [
  "apartment_rental",
  "car_rental",
  "lease",
  "generic",
];

export const CONTRACT_TYPE_LABELS = {
  apartment_rental: "ბინის ქირავნობა",
  car_rental: "მანქანის ქირავნობა",
  lease: "იჯარა",
  generic: "ზოგადი",
};

export const DOC_TYPE_TO_CONTRACT_LIBRARY_TYPE = {
  rental: "apartment_rental",
  rentalCar: "car_rental",
  lease: "lease",
};

export const createEmptyContractArticle = () => ({
  id: makeId(),
  title: "",
  clauses: [{ id: makeId(), text: "", order: 1 }],
  order: 1,
});

export const cloneContractArticle = (article) => ({
  id: makeId(),
  title: article?.title || "",
  clauses: (article?.clauses || []).map((clause, index) => ({
    id: makeId(),
    text: clause?.text || clause?.content || "",
    order: index + 1,
  })),
  order: 1,
});

export const renumberContractArticles = (articles = []) =>
  (articles || []).map((article, articleIndex) => ({
    id: article?.id || makeId(),
    title: article?.title || "",
    clauses: (article?.clauses || article?.subClauses || []).map((clause, clauseIndex) => ({
      id: clause?.id || makeId(),
      text: clause?.text || clause?.content || "",
      order: clauseIndex + 1,
    })),
    order: articleIndex + 1,
  }));

export const normalizeContractArticles = (articles = []) =>
  renumberContractArticles(
    (articles || [])
      .map((article) => {
        const content = String(article?.content ?? "").trim();
        const clauses = (article?.clauses || article?.subClauses || [])
          .map((clause) => ({
            id: clause?.id || makeId(),
            text: String(clause?.text ?? clause?.content ?? "").trim(),
          }))
          .filter((clause) => clause.text.length > 0);

        return {
          id: article?.id || makeId(),
          title: String(article?.title ?? "").trim(),
          clauses:
            clauses.length > 0 || !content
              ? clauses
              : [{ id: makeId(), text: content }],
        };
      })
      .filter((article) => article.title.length > 0 || article.clauses.length > 0),
  );

export const toPdfContractArticles = (articles = []) =>
  normalizeContractArticles(articles).map((article) => ({
    ...article,
    subClauses: article.clauses.map((clause) => ({
      ...clause,
      content: clause.text,
    })),
  }));

export const articlesForLibrary = (article) => ({
  title: String(article?.title || "").trim() || "უსათაურო მუხლი",
  clauses: normalizeContractArticles([article])[0]?.clauses || [],
});
