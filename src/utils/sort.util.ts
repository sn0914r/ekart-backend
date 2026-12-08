export type SortDirection = 1 | -1;
export type SortOrderMap = Record<string, SortDirection>;

export interface ParseSortOptions {
  presets?: Record<string, SortOrderMap>;
  defaultSort?: SortOrderMap;
}

export function parseSort(
  sort?: string | null,
  allowedFields: readonly string[] = [],
  options: ParseSortOptions = {},
): SortOrderMap {
  const { presets = {}, defaultSort = { createdAt: -1 } } = options;

  if (!sort) {
    return { ...defaultSort };
  }

  if (presets[sort]) {
    return { ...presets[sort] };
  }

  const sortOptions: SortOrderMap = {};
  const sortFields = sort.split(",");

  const validSortFields = sortFields.filter((field) => {
    const clean = field.trim().replace(/^-/, "");
    return (allowedFields as readonly string[]).includes(clean);
  });

  validSortFields.forEach((field) => {
    const cleanField = field.trim();
    const isDesc: SortDirection = cleanField.startsWith("-") ? -1 : 1;
    const fieldName = isDesc === -1 ? cleanField.slice(1) : cleanField;

    sortOptions[fieldName] = isDesc;
  });

  if (!sortOptions.createdAt && defaultSort.createdAt) {
    sortOptions.createdAt = defaultSort.createdAt;
  }

  return Object.keys(sortOptions).length > 0 ? sortOptions : { ...defaultSort };
}
