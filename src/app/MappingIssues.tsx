import { useMemo } from 'react';
import { suggestColumnMapping, type ColumnMapping } from '../features/import';

export function MappingIssues({
  headers,
  mapping,
}: {
  headers: readonly string[];
  mapping: ColumnMapping;
}) {
  const suggestions = useMemo(() => suggestColumnMapping(headers), [headers]);
  const issues = suggestions.errors.filter(
    (issue) => issue.field && !mapping[issue.field],
  );
  if (!issues.length) return null;
  return (
    <div className="notice" role="status">
      <strong>
        {issues.length} {issues.length === 1 ? 'field needs' : 'fields need'}{' '}
        manual mapping
      </strong>
      <ul>
        {issues.map((issue) => (
          <li key={issue.field}>
            {issue.category} · Row {issue.row} · {issue.field}. {issue.message}{' '}
            {issue.remediation}
          </li>
        ))}
      </ul>
    </div>
  );
}
