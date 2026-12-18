export interface DocumentsListNavigationState {
  documentsList: {
    documentIds: string[];
    returnTo: string;
  };
}

export function createDocumentsListState(documentIds: string[], returnTo: string): DocumentsListNavigationState {
  return {
    documentsList: {
      documentIds,
      returnTo,
    },
  };
}

export function getDocumentListNavigation(state: unknown, currentId?: string) {
  if (!currentId || !state || typeof state !== "object") return null;

  const listState = (state as Partial<DocumentsListNavigationState>).documentsList;
  if (!listState || !Array.isArray(listState.documentIds) || typeof listState.returnTo !== "string") return null;
  if (!listState.returnTo.startsWith("/documents")) return null;

  const documentIds = listState.documentIds.filter((id): id is string => typeof id === "string");
  const currentIndex = documentIds.indexOf(currentId);
  if (currentIndex < 0) return null;

  return {
    documentIds,
    returnTo: listState.returnTo,
    previousId: currentIndex > 0 ? documentIds[currentIndex - 1] : null,
    nextId: currentIndex < documentIds.length - 1 ? documentIds[currentIndex + 1] : null,
    position: currentIndex + 1,
    total: documentIds.length,
  };
}
