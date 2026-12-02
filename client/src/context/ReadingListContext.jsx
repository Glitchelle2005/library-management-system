import React, { createContext, useContext, useReducer, useEffect, useState, useCallback } from 'react';

export const READING_LIST_STORAGE_KEY = 'readingList';
export const GUEST_READING_LIST_KEY = 'guestReadingList';

export const ADD_BOOK = 'ADD_BOOK';
export const REMOVE_BOOK = 'REMOVE_BOOK';
export const CLEAR_LIST = 'CLEAR_LIST';
export const MERGE_GUEST_LIST = 'MERGE_GUEST_LIST';
export const SET_LIST = 'SET_LIST';

export const ReadingListContext = createContext(null);

function getAccountStorageKey(user) {
  if (!user) return null;
  const identifier = user.id ?? user.email;
  return identifier ? `readingList_user_${identifier}` : null;
}

function readStoredList(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readCurrentUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function hasAuthToken() {
  try {
    return Boolean(localStorage.getItem('token') || localStorage.getItem('access_token'));
  } catch {
    return false;
  }
}

function deduplicateBooks(books) {
  const seen = new Set();
  const merged = [];
  for (const book of books) {
    if (!book || book.id === undefined || book.id === null) continue;
    const key = String(book.id);
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(book);
    }
  }
  return merged;
}

export function readingListReducer(state, action) {
  switch (action.type) {
    case ADD_BOOK: {
      const book = action.payload;
      if (!book || book.id === undefined || book.id === null) {
        return state;
      }
      const exists = state.items.some((item) => String(item.id) === String(book.id));
      if (exists) {
        return state;
      }
      return {
        ...state,
        items: [...state.items, book],
      };
    }

    case REMOVE_BOOK: {
      const targetId =
        typeof action.payload === 'object' && action.payload !== null
          ? action.payload.id
          : action.payload;
      return {
        ...state,
        items: state.items.filter((item) => String(item.id) !== String(targetId)),
      };
    }

    case CLEAR_LIST: {
      return {
        ...state,
        items: [],
      };
    }

    case MERGE_GUEST_LIST: {
      const accountItems = Array.isArray(action.payload?.accountItems)
        ? action.payload.accountItems
        : [];
      const guestItems = Array.isArray(action.payload?.guestItems)
        ? action.payload.guestItems
        : state.items;
      return {
        ...state,
        items: deduplicateBooks([...accountItems, ...guestItems]),
      };
    }

    case SET_LIST: {
      const nextItems = Array.isArray(action.payload) ? action.payload : [];
      return {
        ...state,
        items: deduplicateBooks(nextItems),
      };
    }

    default:
      return state;
  }
}

function initReadingList(initialState) {
  try {
    if (hasAuthToken()) {
      const user = readCurrentUser();
      const accountKey = getAccountStorageKey(user);
      if (accountKey) {
        const accountItems = readStoredList(accountKey);
        if (accountItems.length > 0) {
          return { ...initialState, items: deduplicateBooks(accountItems) };
        }
      }
    }
    const stored = readStoredList(READING_LIST_STORAGE_KEY);
    return { ...initialState, items: deduplicateBooks(stored) };
  } catch {
    return initialState;
  }
}

export function ReadingListProvider({ children }) {
  const [state, dispatch] = useReducer(
    readingListReducer,
    { items: [] },
    initReadingList,
  );
  const [mergeNotice, setMergeNotice] = useState(null);

  // Persist reading list changes to localStorage (and active user's account key when authenticated)
  useEffect(() => {
    try {
      localStorage.setItem(READING_LIST_STORAGE_KEY, JSON.stringify(state.items));
      if (hasAuthToken()) {
        const user = readCurrentUser();
        const accountKey = getAccountStorageKey(user);
        if (accountKey) {
          localStorage.setItem(accountKey, JSON.stringify(state.items));
        }
      } else {
        localStorage.setItem(GUEST_READING_LIST_KEY, JSON.stringify(state.items));
      }
    } catch (err) {
      console.error('Failed to persist reading list to localStorage:', err);
    }
  }, [state.items]);

  const addBook = useCallback((book) => {
    dispatch({ type: ADD_BOOK, payload: book });
  }, []);

  const removeBook = useCallback((bookId) => {
    dispatch({ type: REMOVE_BOOK, payload: bookId });
  }, []);

  const clearList = useCallback(() => {
    dispatch({ type: CLEAR_LIST });
  }, []);

  const isInReadingList = useCallback(
    (bookId) => state.items.some((item) => String(item.id) === String(bookId)),
    [state.items],
  );

  // Stretch feature: Merge a guest's localStorage reading list into their account on login
  const mergeGuestReadingList = useCallback((user) => {
    const accountKey = getAccountStorageKey(user);
    const storedGuest = readStoredList(GUEST_READING_LIST_KEY);
    const activeStored = readStoredList(READING_LIST_STORAGE_KEY);
    const guestItems = deduplicateBooks([...storedGuest, ...activeStored, ...state.items]);
    const existingAccountItems = accountKey ? readStoredList(accountKey) : [];

    const existingIds = new Set(existingAccountItems.map((b) => String(b.id)));
    const newlyMergedCount = guestItems.filter((b) => !existingIds.has(String(b.id))).length;
    const mergedItems = deduplicateBooks([...existingAccountItems, ...guestItems]);

    dispatch({
      type: MERGE_GUEST_LIST,
      payload: {
        accountItems: existingAccountItems,
        guestItems,
      },
    });

    try {
      if (accountKey) {
        localStorage.setItem(accountKey, JSON.stringify(mergedItems));
      }
      localStorage.setItem(READING_LIST_STORAGE_KEY, JSON.stringify(mergedItems));
      localStorage.removeItem(GUEST_READING_LIST_KEY);
    } catch (err) {
      console.error('Failed to persist merged reading list:', err);
    }

    if (newlyMergedCount > 0) {
      setMergeNotice(
        `Merged ${newlyMergedCount} ${newlyMergedCount === 1 ? 'book' : 'books'} from your guest reading list into your account.`,
      );
    } else if (existingAccountItems.length > 0) {
      setMergeNotice(
        `Restored ${existingAccountItems.length} ${existingAccountItems.length === 1 ? 'book' : 'books'} from your account reading list.`,
      );
    }

    return mergedItems;
  }, [state.items]);

  const resetForLogout = useCallback(() => {
    try {
      localStorage.removeItem(READING_LIST_STORAGE_KEY);
      localStorage.removeItem(GUEST_READING_LIST_KEY);
    } catch {
      // ignore storage errors
    }
    setMergeNotice(null);
    dispatch({ type: CLEAR_LIST });
  }, []);

  const dismissMergeNotice = useCallback(() => {
    setMergeNotice(null);
  }, []);

  const value = {
    items: state.items,
    readingList: state.items,
    count: state.items.length,
    dispatch,
    addBook,
    removeBook,
    clearList,
    isInReadingList,
    mergeGuestReadingList,
    resetForLogout,
    mergeNotice,
    dismissMergeNotice,
  };

  return (
    <ReadingListContext.Provider value={value}>
      {children}
    </ReadingListContext.Provider>
  );
}

export function useReadingList() {
  const context = useContext(ReadingListContext);
  if (!context) {
    throw new Error('useReadingList must be used within a ReadingListProvider');
  }
  return context;
}
